import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RecommendationsService {
  constructor(private prisma: PrismaService) {}

  async getInventoryRecommendations(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const products = await this.prisma.product.findMany({
      where: { companyId },
    });

    // Get sales velocity (average daily sales) for each product using SaleItem
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recommendations: any[] = [];

    for (const product of products) {
      // Get sales with items for this product
      const sales = await this.prisma.sale.findMany({
        where: {
          companyId,
          date: { gte: thirtyDaysAgo },
        },
        include: {
          items: {
            where: { productId: product.id },
          },
        },
      });

      // Aggregate quantity from SaleItem
      const totalSold = sales.reduce((sum, sale) => {
        return sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0);
      }, 0);
      
      const avgDailySales = totalSold / 30;

      // Calculate reorder point (days of stock remaining)
      const daysOfStock = product.currentStock > 0 
        ? product.currentStock / (avgDailySales || 1)
        : 0;

      // Risk level
      let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      if (daysOfStock <= 7) {
        riskLevel = 'CRITICAL';
      } else if (daysOfStock <= 14) {
        riskLevel = 'HIGH';
      } else if (daysOfStock <= 21) {
        riskLevel = 'MEDIUM';
      } else {
        riskLevel = 'LOW';
      }

      // Recommended order quantity (30 days of stock - current stock)
      const recommendedOrderQty = Math.max(0, Math.ceil(avgDailySales * 30) - product.currentStock);

      recommendations.push({
        productId: product.id,
        productName: product.name,
        currentStock: product.currentStock,
        minStock: product.minStock,
        avgDailySales: Number(avgDailySales.toFixed(2)),
        daysOfStock: Number(daysOfStock.toFixed(1)),
        riskLevel,
        recommendedOrderQty,
        recommendedOrderDate: riskLevel === 'CRITICAL' || riskLevel === 'HIGH' 
          ? 'Order immediately' 
          : `Order in ${Math.max(0, Math.ceil(daysOfStock - 14))} days`,
        message: this.generateInventoryMessage(product.name, daysOfStock, riskLevel),
      });
    }

    // Sort by risk level (highest first)
    const riskOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    recommendations.sort((a, b) => riskOrder[a.riskLevel] - riskOrder[b.riskLevel]);

    return {
      recommendations,
      summary: {
        critical: recommendations.filter(r => r.riskLevel === 'CRITICAL').length,
        high: recommendations.filter(r => r.riskLevel === 'HIGH').length,
        medium: recommendations.filter(r => r.riskLevel === 'MEDIUM').length,
        low: recommendations.filter(r => r.riskLevel === 'LOW').length,
      },
    };
  }

  async getExpenseRecommendations(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get expense data
    const expenses = await this.prisma.expense.findMany({
      where: {
        companyId,
        date: { gte: thirtyDaysAgo },
      },
    });

    // Get revenue for comparison
    const sales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: thirtyDaysAgo },
      },
      _sum: { totalPrice: true },
    });

    const totalRevenue = sales._sum.totalPrice?.toNumber() || 0;
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount?.toNumber() || 0), 0);
    const expenseRatio = totalRevenue > 0 ? totalExpenses / totalRevenue : 0;

    const recommendations: any[] = [];

    // Check expense ratio
    if (expenseRatio > 0.8) {
      recommendations.push({
        type: 'CRITICAL',
        category: 'EXPENSE_RATIO',
        title: 'Gastos excesivos',
        message: 'Los gastos representan más del 80% de los ingresos. Se requiere acción inmediata.',
        currentRatio: Number((expenseRatio * 100).toFixed(1)),
        targetRatio: 70,
      });
    } else if (expenseRatio > 0.7) {
      recommendations.push({
        type: 'WARNING',
        category: 'EXPENSE_RATIO',
        title: 'Ratio de gastos elevado',
        message: 'Los gastos están en un nivel alto. Considere reducir costos.',
        currentRatio: Number((expenseRatio * 100).toFixed(1)),
        targetRatio: 70,
      });
    }

    // Find expense anomalies (expenses that are significantly higher than average)
    const byCategory: Record<string, number[]> = {};
    for (const expense of expenses) {
      if (!byCategory[expense.category]) {
        byCategory[expense.category] = [];
      }
      byCategory[expense.category].push(expense.amount?.toNumber() || 0);
    }

    for (const [category, amounts] of Object.entries(byCategory)) {
      if (amounts.length >= 2) {
        const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
        const latest = amounts[amounts.length - 1];
        
        if (latest > avg * 1.5) {
          recommendations.push({
            type: 'INFO',
            category: 'ANOMALY',
            title: `Gasto elevado en ${category}`,
            message: `El gasto en ${category} es ${((latest / avg - 1) * 100).toFixed(0)}% mayor al promedio.`,
            currentValue: latest,
            averageValue: Number(avg.toFixed(2)),
          });
        }
      }
    }

    // Check for recurring expenses that might be unnecessary
    const recurringExpenses = expenses.filter(e => e.isRecurring);
    if (recurringExpenses.length > 0) {
      const totalRecurring = recurringExpenses.reduce((sum, e) => sum + (e.amount?.toNumber() || 0), 0);
      recommendations.push({
        type: 'INFO',
        category: 'RECURRING',
        title: 'Gastos recurrentes identificados',
        message: `Tiene ${recurringExpenses.length} gastos recurrentes por un total de $${totalRecurring.toFixed(2)}/mes.`,
        totalRecurring: totalRecurring,
        count: recurringExpenses.length,
      });
    }

    return {
      recommendations,
      expenseRatio: Number((expenseRatio * 100).toFixed(1)),
    };
  }

  async getPricingRecommendations(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const products = await this.prisma.product.findMany({
      where: { companyId },
    });

    const recommendations: any[] = [];

    for (const product of products) {
      // Get sales data using SaleItem
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const sales = await this.prisma.sale.findMany({
        where: {
          companyId,
          date: { gte: thirtyDaysAgo },
        },
        include: {
          items: {
            where: { productId: product.id },
          },
        },
      });

      // Aggregate quantity from SaleItem
      const totalSold = sales.reduce((sum, sale) => {
        return sum + sale.items.reduce((itemSum, item) => itemSum + item.quantity, 0);
      }, 0);
      
      if (totalSold === 0) {
        recommendations.push({
          productId: product.id,
          productName: product.name,
          currentPrice: product.sellingPrice?.toNumber() || 0,
          recommendation: 'Consider降价 o mejorar la visibilidad del producto',
          reason: 'No hay ventas en los últimos 30 días',
        });
        continue;
      }

      // If cost price is available, check margin
      if (product.costPrice) {
        const margin = ((product.sellingPrice?.toNumber() || 0) - product.costPrice?.toNumber()) / (product.sellingPrice?.toNumber() || 1) * 100;
        
        if (margin < 20) {
          recommendations.push({
            productId: product.id,
            productName: product.name,
            currentPrice: product.sellingPrice?.toNumber() || 0,
            costPrice: product.costPrice?.toNumber() || 0,
            currentMargin: Number(margin.toFixed(1)),
            recommendation: 'Considere aumentar el precio',
            reason: `Margen actual es solo ${margin.toFixed(1)}%`,
          });
        }
      }

      // Check for bulk discount opportunity
      if (totalSold > 50) {
        recommendations.push({
          productId: product.id,
          productName: product.name,
          totalSales: totalSold,
          recommendation: 'Considere ofrecer descuentos por cantidad',
          reason: `Alto volumen de ventas (${totalSold} unidades/mes)`,
        });
      }
    }

    return recommendations;
  }

  private generateInventoryMessage(productName: string, daysOfStock: number, riskLevel: string): string {
    switch (riskLevel) {
      case 'CRITICAL':
        return `Según tus ventas actuales, podrías quedarte sin ${productName} en ${Math.ceil(daysOfStock)} días.`;
      case 'HIGH':
        return `${productName} se agotará pronto. Considere reordernar en los próximos días.`;
      case 'MEDIUM':
        return `Stock de ${productName} está en nivel aceptable. Monitoree las ventas.`;
      default:
        return `Stock de ${productName} está saludable.`;
    }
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

