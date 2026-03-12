import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InsightType, InsightCategory } from '@prisma/client';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getSalesAnalytics(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    // Last 30 days vs previous 30 days
    const last30Days = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
      _count: true,
    });

    const previous30Days = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
      },
      _sum: { totalPrice: true },
      _count: true,
    });

    const last30Revenue = last30Days._sum.totalPrice?.toNumber() || 0;
    const prev30Revenue = previous30Days._sum.totalPrice?.toNumber() || 0;
    
    const growthPercent = prev30Revenue > 0
      ? ((last30Revenue - prev30Revenue) / prev30Revenue) * 100
      : 0;

    // Top products - now using SaleItem
    const salesWithItems = await this.prisma.sale.findMany({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    // Aggregate top products from items
    const productRevenue: Record<string, { revenue: number; quantity: number; name: string }> = {};
    for (const sale of salesWithItems) {
      for (const item of sale.items) {
        if (!productRevenue[item.productId]) {
          productRevenue[item.productId] = { revenue: 0, quantity: 0, name: item.product?.name || 'Unknown' };
        }
        productRevenue[item.productId].revenue += item.totalPrice.toNumber();
        productRevenue[item.productId].quantity += item.quantity;
      }
    }

    const topProductsWithDetails = Object.entries(productRevenue)
      .map(([productId, data]) => ({
        productId,
        productName: data.name,
        totalRevenue: data.revenue,
        totalQuantity: data.quantity,
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 10);

    // Sales by channel
    const byChannel = await this.prisma.sale.groupBy({
      by: ['channel'],
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
      _count: true,
    });

    return {
      growth: Number(growthPercent.toFixed(2)),
      last30Days: {
        revenue: last30Revenue,
        transactions: last30Days._count,
      },
      previous30Days: {
        revenue: prev30Revenue,
        transactions: previous30Days._count,
      },
      topProducts: topProductsWithDetails,
      byChannel: byChannel.map(c => ({
        channel: c.channel,
        revenue: c._sum.totalPrice?.toNumber() || 0,
        transactions: c._count,
      })),
    };
  }

  async getExpenseAnalytics(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Current month expenses
    const currentExpenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
      _count: true,
    });

    // By category
    const byCategory = await this.prisma.expense.groupBy({
      by: ['category'],
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
    });

    // Recurring vs one-time
    const recurring = await this.prisma.expense.groupBy({
      by: ['isRecurring'],
      where: { companyId },
      _sum: { amount: true },
    });

    return {
      totalExpenses: currentExpenses._sum.amount?.toNumber() || 0,
      transactionCount: currentExpenses._count,
      byCategory: byCategory.map(c => ({
        category: c.category,
        amount: c._sum.amount?.toNumber() || 0,
        count: c._count,
      })),
      recurring: {
        total: recurring
          .filter(r => r.isRecurring)
          .reduce((sum, r) => sum + (r._sum.amount?.toNumber() || 0), 0),
        oneTime: recurring
          .filter(r => !r.isRecurring)
          .reduce((sum, r) => sum + (r._sum.amount?.toNumber() || 0), 0),
      },
    };
  }

  async generateInsights(companyId: string, userId: string, clearExisting: boolean = true) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Clear existing insights before generating new ones to avoid accumulation
    if (clearExisting) {
      await this.prisma.insight.deleteMany({
        where: { companyId },
      });
    }

    const insights: any[] = [];
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Sales trend - this week vs last week
    const thisWeekSales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: sevenDaysAgo } },
      _sum: { totalPrice: true },
    });

    const lastWeekSales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: fourteenDaysAgo, lt: sevenDaysAgo },
      },
      _sum: { totalPrice: true },
    });

    const thisWeek = thisWeekSales._sum.totalPrice?.toNumber() || 0;
    const lastWeek = lastWeekSales._sum.totalPrice?.toNumber() || 0;

    if (lastWeek > 0) {
      const changePercent = ((thisWeek - lastWeek) / lastWeek) * 100;
      
      // Lowered threshold from 20% to 10% for more frequent insights
      if (changePercent <= -10) {
        insights.push({
          type: 'ALERT',
          category: 'SALES',
          title: 'Ventas en Descenso',
          message: `Las ventas bajaron ${Math.abs(changePercent).toFixed(0)}% esta semana comparado con la anterior.`,
          metric: thisWeek,
          previousMetric: lastWeek,
        });
      } else if (changePercent >= 10) {
        insights.push({
          type: 'OPPORTUNITY',
          category: 'SALES',
          title: 'Crecimiento en Ventas',
          message: `Las ventas crecieron ${changePercent.toFixed(0)}% esta semana. ¡Excelente rendimiento!`,
          metric: thisWeek,
          previousMetric: lastWeek,
        });
      } else {
        // Always add an INFO insight even if change is small
        insights.push({
          type: 'INFO',
          category: 'SALES',
          title: 'Ventas Estables',
          message: `Las ventas se mantuvieron relativamente estables esta semana (${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(1)}%).`,
          metric: thisWeek,
          previousMetric: lastWeek,
        });
      }
    } else if (thisWeek > 0) {
      // First week with sales
      insights.push({
        type: 'INFO',
        category: 'SALES',
        title: 'Primeras Ventas Registradas',
        message: `Esta semana se registraron ventas por ${thisWeek.toFixed(2)}. ¡Bienvenido al mundo del análisis!`,
        metric: thisWeek,
      });
    }

    // Check for low stock products - lowered threshold
    const lowStockProducts = await this.prisma.product.findMany({
      where: {
        companyId,
        currentStock: { lte: 15 }, // Changed from 10 to 15
      },
    });

    if (lowStockProducts.length > 0) {
      insights.push({
        type: 'WARNING',
        category: 'INVENTORY',
        title: 'Productos con Stock Bajo',
        message: `${lowStockProducts.length} productos tienen stock bajo. Considere reordernar pronto.`,
        metric: lowStockProducts.length,
      });
    } else {
      // Add positive insight if stock is good
      const totalProducts = await this.prisma.product.count({ where: { companyId } });
      if (totalProducts > 0) {
        insights.push({
          type: 'INFO',
          category: 'INVENTORY',
          title: 'Inventario Saludable',
          message: 'Todos tus productos tienen stock adecuado. ¡Buen trabajo!',
          metric: totalProducts,
        });
      }
    }

    // Check expense anomalies - lowered threshold from 70% to 60%
    const monthRevenue = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const monthExpenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const revenue = monthRevenue._sum.totalPrice?.toNumber() || 0;
    const expenses = monthExpenses._sum.amount?.toNumber() || 0;

    if (revenue > 0 && (expenses / revenue) > 0.6) {
      insights.push({
        type: 'WARNING',
        category: 'EXPENSE',
        title: 'Ratio de Gastos Elevado',
        message: 'Los gastos representan más del 60% de los ingresos. Considere optimizar costos.',
        metric: expenses / revenue * 100,
      });
    } else if (revenue > 0 && expenses > 0 && (expenses / revenue) < 0.4) {
      insights.push({
        type: 'OPPORTUNITY',
        category: 'EXPENSE',
        title: 'Excelente Eficiencia',
        message: 'Los gastos representan menos del 40% de los ingresos. ¡Buena rentabilidad!',
        metric: expenses / revenue * 100,
      });
    }

    // Add monthly comparison insight
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

    const currentMonthSales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: currentMonth } },
      _sum: { totalPrice: true },
    });

    const lastMonthSalesTotal = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: lastMonthStart, lte: lastMonthEnd } },
      _sum: { totalPrice: true },
    });

    const currentMonthRevenue = currentMonthSales._sum.totalPrice?.toNumber() || 0;
    const lastMonthRevenue = lastMonthSalesTotal._sum.totalPrice?.toNumber() || 0;

    if (lastMonthRevenue > 0) {
      const monthChangePercent = ((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100;
      if (monthChangePercent >= 5) {
        insights.push({
          type: 'OPPORTUNITY',
          category: 'SALES',
          title: 'Buen Mes',
          message: `Este mes llevas ${monthChangePercent.toFixed(0)}% más de ventas que el mes anterior.`,
          metric: currentMonthRevenue,
          previousMetric: lastMonthRevenue,
        });
      } else if (monthChangePercent <= -5) {
        insights.push({
          type: 'ALERT',
          category: 'SALES',
          title: 'Mes Difícil',
          message: `Este mes tienes ${Math.abs(monthChangePercent).toFixed(0)}% menos de ventas que el mes anterior.`,
          metric: currentMonthRevenue,
          previousMetric: lastMonthRevenue,
        });
      }
    }

    // Save insights to database
    for (const insight of insights) {
      await this.prisma.insight.create({
        data: {
          companyId,
          type: insight.type as InsightType,
          category: insight.category as InsightCategory,
          title: insight.title,
          message: insight.message,
          metric: insight.metric,
          previousMetric: insight.previousMetric,
        },
      });
    }

    return insights;
  }

  async getInsights(companyId: string, userId: string, unreadOnly: boolean = false) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.insight.findMany({
      where: {
        companyId,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async markInsightAsRead(insightId: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.insight.update({
      where: { id: insightId },
      data: { isRead: true },
    });
  }

  async deleteInsight(insightId: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Verify the insight belongs to this company
    const insight = await this.prisma.insight.findFirst({
      where: { id: insightId, companyId },
    });

    if (!insight) {
      throw new ForbiddenException('Insight not found');
    }

    return this.prisma.insight.delete({
      where: { id: insightId },
    });
  }

  async deleteAllInsights(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.insight.deleteMany({
      where: { companyId },
    });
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

