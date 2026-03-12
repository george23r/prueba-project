import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCompanyDto, UpdateCompanyDto } from './dto';

@Injectable()
export class CompaniesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreateCompanyDto) {
    return this.prisma.company.create({
      data: {
        userId,
        name: dto.name,
        industry: dto.industryEnum,
        size: dto.sizeEnum,
        currency: dto.currency || 'USD',
        country: dto.country,
      },
    });
  }

  async findAllByUser(userId: string) {
    return this.prisma.company.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Admin methods - Get all companies without user restriction
  async findAllForAdmin() {
    return this.prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        _count: {
          select: {
            sales: true,
            expenses: true,
            products: true,
            alerts: true,
          },
        },
      },
    });
  }

  // Admin method - Get company by ID without user restriction
  async findByIdAdmin(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            sales: true,
            expenses: true,
            products: true,
            alerts: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return company;
  }

  // Admin method - Update company without user restriction
  async updateByAdmin(id: string, dto: UpdateCompanyDto) {
    await this.findByIdAdmin(id); // Verify exists

    return this.prisma.company.update({
      where: { id },
      data: dto,
    });
  }

  // Admin method - Get company statistics
  async getCompanyStats(id: string) {
    const company = await this.findByIdAdmin(id);

    // Get sales stats
    const salesStats = await this.prisma.sale.aggregate({
      where: { companyId: id },
      _sum: { totalPrice: true },
      _count: true,
    });

    // Get expenses stats
    const expensesStats = await this.prisma.expense.aggregate({
      where: { companyId: id },
      _sum: { amount: true },
      _count: true,
    });

    // Get products count
    const productsCount = await this.prisma.product.count({
      where: { companyId: id },
    });

    // Get active alerts
    const alertsCount = await this.prisma.alert.count({
      where: { companyId: id, status: 'ACTIVE' },
    });

    // Get recent sales
    const recentSales = await this.prisma.sale.findMany({
      where: { companyId: id },
      orderBy: { date: 'desc' },
      take: 5,
      include: {
        items: {
          include: {
            product: {
              select: { name: true },
            },
          },
        },
      },
    });

    return {
      company,
      stats: {
        totalSales: salesStats._sum.totalPrice?.toNumber() || 0,
        salesCount: salesStats._count,
        totalExpenses: expensesStats._sum.amount?.toNumber() || 0,
        expensesCount: expensesStats._count,
        productsCount,
        activeAlerts: alertsCount,
      },
      recentSales,
    };
  }

  async findById(id: string, userId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            sales: true,
            expenses: true,
            products: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (company.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return company;
  }

  async update(id: string, userId: string, dto: UpdateCompanyDto) {
    await this.findById(id, userId); // Verify ownership

    return this.prisma.company.update({
      where: { id },
      data: dto,
    });
  }

  async delete(id: string, userId: string) {
    await this.findById(id, userId); // Verify ownership

    return this.prisma.company.delete({
      where: { id },
    });
  }
}

