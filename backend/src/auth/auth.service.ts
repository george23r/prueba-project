
import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../common/email.service';
import { AuditLogService, AuditAction } from '../common/audit-log.service';
import { RegisterDto, LoginDto, VerifyEmailDto, ForgotPasswordDto, ResetPasswordDto } from './dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private emailService: EmailService,
    private auditLogService: AuditLogService,
  ) {}

  async register(dto: RegisterDto) {
    const { email, password, name } = dto;

    // Check if user exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Generate email verification token
    const emailVerificationToken = randomBytes(32).toString('hex');

    // Create user
    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        emailVerificationToken,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    // Send verification email
    await this.emailService.sendEmailVerification(email, emailVerificationToken);

    // Generate tokens
    const tokens = await this.generateTokens(user.id, user.email, user.role);

    // Audit log
    await this.auditLogService.log({
      userId: user.id,
      action: AuditAction.USER_REGISTERED,
      entityType: 'User',
      entityId: user.id,
      metadata: { email, plan: 'FREE' },
    });

    return {
      user: {
        ...user,
        emailVerified: false, // Will be true after verification
      },
      ...tokens,
      message: 'Registro exitoso. Por favor verifica tu email.',
    };
  }

  async verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { emailVerificationToken: token },
    });

    if (!user) {
      throw new BadRequestException('Token de verificación inválido o expirado');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
      },
    });

    // Audit log
    await this.auditLogService.log({
      userId: user.id,
      action: AuditAction.USER_EMAIL_VERIFIED,
      entityType: 'User',
      entityId: user.id,
    });

    return { success: true, message: 'Email verificado exitosamente' };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const { email } = dto;

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    // Always return success to prevent email enumeration
    if (!user) {
      return { message: 'Si el email existe, recibirás un enlace para restablecer tu contraseña' };
    }

    // Generate password reset token (valid for 1 hour)
    const passwordResetToken = randomBytes(32).toString('hex');
    const passwordResetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken,
        passwordResetTokenExpiry,
      },
    });

    await this.emailService.sendPasswordReset(email, passwordResetToken);

    // Audit log
    await this.auditLogService.log({
      userId: user.id,
      action: AuditAction.USER_PASSWORD_RESET_REQUESTED,
      entityType: 'User',
      entityId: user.id,
    });

    return { message: 'Si el email existe, recibirás un enlace para restablecer tu contraseña' };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const { token, newPassword } = dto;

    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user) {
      throw new BadRequestException('Token de restablecimiento inválido o expirado');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetTokenExpiry: null,
        failedLoginAttempts: 0, // Reset failed attempts on successful reset
      },
    });

    // Audit log
    await this.auditLogService.log({
      userId: user.id,
      action: AuditAction.USER_PASSWORD_RESET_COMPLETED,
      entityType: 'User',
      entityId: user.id,
    });

    return { message: 'Contraseña restablecida exitosamente' };
  }

  async login(dto: LoginDto) {
    const { email, username, password } = dto;

    // Find user by email or username
    let user;
    if (email) {
      user = await this.prisma.user.findUnique({
        where: { email },
      });
    } else if (username) {
      user = await this.prisma.user.findFirst({
        where: { name: username },
      });
    }

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Check if account is locked
    if (user.lockoutEnd && user.lockoutEnd > new Date()) {
      const remainingMinutes = Math.ceil((user.lockoutEnd.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(
        `Cuenta bloqueada. Intenta de nuevo en ${remainingMinutes} minutos.`,
      );
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      // Increment failed login attempts
      const failedAttempts = user.failedLoginAttempts + 1;
      const lockoutEnd = failedAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null; // Lock for 15 min after 5 attempts

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: failedAttempts,
          lockoutEnd,
        },
      });

      if (lockoutEnd) {
        throw new UnauthorizedException('Demasiados intentos fallidos. Cuenta bloqueada por 15 minutos.');
      }

      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Reset failed attempts on successful login
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockoutEnd: null,
      },
    });

    // Generate tokens
    const tokens = await this.generateTokens(user.id, user.email, user.role);

    // Audit log
    await this.auditLogService.log({
      userId: user.id,
      action: AuditAction.USER_LOGIN,
      entityType: 'User',
      entityId: user.id,
      metadata: { email: user.email },
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        emailVerified: user.emailVerified,
      },
      ...tokens,
    };
  }

  async refreshTokens(userId: string, email: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    const tokens = await this.generateTokens(userId, email, user?.role);
    return tokens;
  }

  async validateUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        avatar: true,
      },
    });

    return user;
  }

  private async generateTokens(userId: string, email: string, role?: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, role },
        { secret: process.env.JWT_SECRET, expiresIn: '7d' },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, role, type: 'refresh' },
        { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '30d' },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }
}

