import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto } from './dto';
import { parseLocalDate } from '../common/date.utils';

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: string, userId: string, dto: CreateExpenseDto) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.expense.create({
      data: {
        companyId,
        category: dto.category,
        description: dto.description,
        amount: dto.amount,
        isRecurring: dto.isRecurring || false,
        recurringPeriod: dto.recurringPeriod,
date: new Date(dto.date + 'T12:00:00'),
      },
    });
  }

  async findAll(companyId: string, userId: string, filters?: ExpenseFiltersDto) {
    await this.verifyCompanyOwnership(companyId, userId);

    const where: any = { companyId };

    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: parseLocalDate(filters.startDate),
        lte: parseLocalDate(filters.endDate),
      };
    }

    if (filters?.category) {
      where.category = filters.category;
    }

    return this.prisma.expense.findMany({
      where,
      orderBy: { date: 'desc' },
      take: filters?.limit || 100,
      skip: filters?.offset || 0,
    });
  }

  async findById(id: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const expense = await this.prisma.expense.findFirst({
      where: { id, companyId },
    });

    if (!expense) {
      throw new NotFoundException('Expense not found');
    }

    return expense;
  }

  async update(id: string, companyId: string, userId: string, dto: UpdateExpenseDto) {
    await this.findById(id, companyId, userId);

    const data: any = { ...dto };
if (dto.date) {
      data.date = new Date(dto.date + 'T12:00:00');
    }

    return this.prisma.expense.update({
      where: { id },
      data,
    });
  }

  async delete(id: string, companyId: string, userId: string) {
    await this.findById(id, companyId, userId);

    return this.prisma.expense.delete({
      where: { id },
    });
  }

  async getExpensesSummary(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Current month expenses
    const currentMonthExpenses = await this.prisma.expense.aggregate({
      where: {
        companyId,
        date: { gte: startOfMonth },
      },
      _sum: { amount: true },
      _count: true,
    });

    // Total expenses
    const totalExpenses = await this.prisma.expense.aggregate({
      where: { companyId },
      _sum: { amount: true },
      _count: true,
    });

    // By category
    const byCategory = await this.prisma.expense.groupBy({
      by: ['category'],
      where: { companyId },
      _sum: { amount: true },
    });

    return {
      totalExpenses: totalExpenses._sum.amount?.toNumber() || 0,
      totalTransactions: totalExpenses._count,
      currentMonthExpenses: currentMonthExpenses._sum.amount?.toNumber() || 0,
      currentMonthTransactions: currentMonthExpenses._count,
      byCategory: byCategory.map(cat => ({
        category: cat.category,
        total: cat._sum.amount?.toNumber() || 0,
      })),
    };
  }

  private async verifyCompanyOwnership(companyId: string, userId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company || company.userId !== userId) {
      throw new ForbiddenException('Access denied to this company');
    }
  }
}

