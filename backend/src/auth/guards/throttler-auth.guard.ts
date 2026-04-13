import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerException } from '@nestjs/throttler';
import { ExecutionContext } from '@nestjs/common';

@Injectable()
export class ThrottlerAuthGuard extends ThrottlerGuard {
  protected async throwThrottlingException(context: ExecutionContext): Promise<void> {
    throw new ThrottlerException(
      'Demasiados intentos de autenticación. Por favor espera 60 segundos antes de intentar de nuevo.',
    );
  }

  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Usar IP + User Agent como identificador único
    return req.ip || req.connection?.remoteAddress || 'unknown';
  }
}
