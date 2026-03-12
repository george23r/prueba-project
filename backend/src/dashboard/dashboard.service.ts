import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getSummary(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Sales data
    const currentMonthSales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: startOfMonth } },
      _sum: { totalPrice: true },
      _count: true,
    });

    const lastMonthSales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: startOfLastMonth, lte: endOfLastMonth },
      },
      _sum: { totalPrice: true },
    });

    // Expenses data
    const currentMonthExpenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: startOfMonth } },
      _sum: { amount: true },
      _count: true,
    });

    // Total sales
    const totalSales = await this.prisma.sale.aggregate({
      where: { companyId },
      _sum: { totalPrice: true },
    });

    // Total expenses
    const totalExpenses = await this.prisma.expense.aggregate({
      where: { companyId },
      _sum: { amount: true },
    });

    // Calculate profits
    const currentRevenue = currentMonthSales._sum.totalPrice?.toNumber() || 0;
    const lastRevenue = lastMonthSales._sum.totalPrice?.toNumber() || 0;
    const currentExpenses = currentMonthExpenses._sum.amount?.toNumber() || 0;
    const totalRevenue = totalSales._sum.totalPrice?.toNumber() || 0;
    const totalExpensesAmount = totalExpenses._sum.amount?.toNumber() || 0;

    const currentProfit = currentRevenue - currentExpenses;
    const totalProfit = totalRevenue - totalExpensesAmount;

    // Growth calculation
    const growth = lastRevenue > 0
      ? ((currentRevenue - lastRevenue) / lastRevenue) * 100
      : 0;

    // Get recent insights
    const recentInsights = await this.prisma.insight.findMany({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    // Get company health score
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { businessHealthScore: true },
    });

    return {
      sales: {
        totalRevenue,
        currentMonthRevenue: currentRevenue,
        lastMonthRevenue: lastRevenue,
        growth: Number(growth.toFixed(2)),
        transactions: currentMonthSales._count,
      },
      expenses: {
        totalExpenses: totalExpensesAmount,
        currentMonthExpenses: currentExpenses,
        transactions: currentMonthExpenses._count,
      },
      profit: {
        totalProfit,
        currentMonthProfit: currentProfit,
      },
      healthScore: company?.businessHealthScore || 75,
      recentInsights,
    };
  }

  async getCharts(companyId: string, userId: string, period: string = 'month') {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    let startDate: Date;
    let groupBy: string;

    switch (period) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        groupBy = 'day';
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        groupBy = 'day';
        break;
      case 'quarter':
        startDate = new Date(now.getFullYear(), now.getMonth() - 3, 1);
        groupBy = 'week';
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        groupBy = 'month';
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        groupBy = 'day';
    }

    // Get sales data
    const sales = await this.prisma.sale.findMany({
      where: {
        companyId,
        date: { gte: startDate },
      },
      select: {
        date: true,
        totalPrice: true,
      },
      orderBy: { date: 'asc' },
    });

    // Get expenses data
    const expenses = await this.prisma.expense.findMany({
      where: {
        companyId,
        date: { gte: startDate },
      },
      select: {
        date: true,
        amount: true,
      },
      orderBy: { date: 'asc' },
    });

    // Transform data into chart format
    const salesByDate = this.groupByDate(sales, groupBy);
    const expensesByDate = this.groupByDate(expenses, groupBy);

    // Get all unique dates
    const allDates = new Set([...Object.keys(salesByDate), ...Object.keys(expensesByDate)]);
    const chartData = Array.from(allDates).sort().map(date => ({
      date,
      sales: salesByDate[date] || 0,
      expenses: expensesByDate[date] || 0,
      profit: (salesByDate[date] || 0) - (expensesByDate[date] || 0),
    }));

    return chartData;
  }

  async getAlerts(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Obtener alertas activas de la tabla Alert
    const alerts = await this.prisma.alert.findMany({
      where: {
        companyId,
        status: 'ACTIVE',
      },
      orderBy: [
        { severity: 'asc' }, // CRITICAL primero
        { triggeredAt: 'desc' },
      ],
      take: 10,
    });

    // Transformar al formato esperado por el frontend
    return alerts.map(alert => ({
      id: alert.id,
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      metric: alert.metric?.toNumber(),
      threshold: alert.threshold?.toNumber(),
      relatedId: alert.relatedId,
      relatedType: alert.relatedType,
      triggeredAt: alert.triggeredAt,
    }));
  }

  private groupByDate(data: any[], groupBy: string): Record<string, number> {
    const result: Record<string, number> = {};

    for (const item of data) {
      const date = new Date(item.date);
      let key: string;

      switch (groupBy) {
        case 'day':
          key = date.toISOString().split('T')[0];
          break;
        case 'week':
          const weekStart = new Date(date);
          weekStart.setDate(date.getDate() - date.getDay());
          key = weekStart.toISOString().split('T')[0];
          break;
        case 'month':
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          break;
        default:
          key = date.toISOString().split('T')[0];
      }

      const value = item.totalPrice?.toNumber() || item.amount?.toNumber() || 0;
      result[key] = (result[key] || 0) + value;
    }

    return result;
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

