import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RiskSeverity, RiskType } from '@prisma/client';

@Injectable()
export class RisksService {
  constructor(private prisma: PrismaService) {}

  async getRiskAssessments(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Get current risk assessments
    const risks = await this.prisma.riskAssessment.findMany({
      where: { companyId },
      orderBy: { severity: 'asc' },
    });

    // If no risks exist, generate them
    if (risks.length === 0) {
      await this.generateRiskAssessments(companyId, userId);
      return this.prisma.riskAssessment.findMany({
        where: { companyId },
        orderBy: { severity: 'asc' },
      });
    }

    return risks;
  }

  async getHealthScore(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Get all risk scores
    const risks = await this.prisma.riskAssessment.findMany({
      where: { companyId },
    });

    // Calculate health score
    let healthScore = 100;
    const riskFactors: any[] = [];

    for (const risk of risks) {
      const riskWeight = this.getRiskWeight(risk.type);
      const scoreReduction = (risk.score.toNumber() / 100) * riskWeight * 20;
      healthScore -= scoreReduction;

      riskFactors.push({
        type: risk.type,
        severity: risk.severity,
        score: risk.score.toNumber(),
        description: risk.description,
      });
    }

    // Ensure health score is between 0 and 100
    healthScore = Math.max(0, Math.min(100, healthScore));

    // Update company health score
    await this.prisma.company.update({
      where: { id: companyId },
      data: { businessHealthScore: healthScore },
    });

    // Get health status
    let status: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL';
    if (healthScore >= 90) status = 'EXCELLENT';
    else if (healthScore >= 75) status = 'GOOD';
    else if (healthScore >= 50) status = 'FAIR';
    else if (healthScore >= 25) status = 'POOR';
    else status = 'CRITICAL';

    return {
      healthScore: Number(healthScore.toFixed(2)),
      status,
      riskFactors,
      summary: {
        critical: risks.filter(r => r.severity === 'CRITICAL').length,
        high: risks.filter(r => r.severity === 'HIGH').length,
        medium: risks.filter(r => r.severity === 'MEDIUM').length,
        low: risks.filter(r => r.severity === 'LOW').length,
      },
    };
  }

  private async generateRiskAssessments(companyId: string, userId: string) {
    const risks: any[] = [];

    // Check for sales decline risk
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const last30DaysSales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const prev30DaysSales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
      },
      _sum: { totalPrice: true },
    });

    const last30 = last30DaysSales._sum.totalPrice?.toNumber() || 0;
    const prev30 = prev30DaysSales._sum.totalPrice?.toNumber() || 0;

    if (prev30 > 0) {
      const declinePercent = ((prev30 - last30) / prev30) * 100;
      
      if (declinePercent > 30) {
        risks.push({
          companyId,
          type: 'SALES_DECLINE' as RiskType,
          severity: 'CRITICAL' as RiskSeverity,
          score: Math.min(100, declinePercent),
          description: `Las ventas han caído un ${declinePercent.toFixed(1)}% en los últimos 30 días.`,
          recommendation: 'Revise su estrategia de ventas y marketing. Considere promociones o nuevas líneas de productos.',
        });
      } else if (declinePercent > 15) {
        risks.push({
          companyId,
          type: 'SALES_DECLINE' as RiskType,
          severity: 'HIGH' as RiskSeverity,
          score: Math.min(100, declinePercent * 2),
          description: `Las ventas han caído un ${declinePercent.toFixed(1)}% en los últimos 30 días.`,
          recommendation: 'Analice las causas de la caída y tome medidas correctivas.',
        });
      }
    }

    // Check for concentration risk (dependence on single product) using SaleItem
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

    // Aggregate revenue by product
    const productRevenue: Record<string, number> = {};
    for (const sale of salesWithItems) {
      for (const item of sale.items) {
        if (!productRevenue[item.productId]) {
          productRevenue[item.productId] = 0;
        }
        productRevenue[item.productId] += item.totalPrice.toNumber();
      }
    }

    // Find top product
    let topProductId: string | null = null;
    let topProductRevenue = 0;
    for (const [prodId, revenue] of Object.entries(productRevenue)) {
      if (revenue > topProductRevenue) {
        topProductRevenue = revenue;
        topProductId = prodId;
      }
    }

    if (topProductId && topProductRevenue > 0) {
      const totalRevenue = last30;
      
      if (totalRevenue > 0 && (topProductRevenue / totalRevenue) > 0.8) {
        risks.push({
          companyId,
          type: 'CONCENTRATION' as RiskType,
          severity: 'HIGH' as RiskSeverity,
          score: (topProductRevenue / totalRevenue) * 100,
          description: 'Más del 80% de los ingresos dependen de un solo producto.',
          recommendation: 'Diversifique su cartera de productos para reducir riesgos.',
        });
      }
    }

    // Check for expense risk
    const expenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const expenseAmount = expenses._sum.amount?.toNumber() || 0;
    
    if (last30 > 0) {
      const expenseRatio = expenseAmount / last30;
      
      if (expenseRatio > 0.9) {
        risks.push({
          companyId,
          type: 'EXPENSE' as RiskType,
          severity: 'CRITICAL' as RiskSeverity,
          score: expenseRatio * 100,
          description: 'Los gastos superan el 90% de los ingresos.',
          recommendation: 'Reduzca costos urgentemente. Revise gastos fijos y considere recortes.',
        });
      } else if (expenseRatio > 0.75) {
        risks.push({
          companyId,
          type: 'EXPENSE' as RiskType,
          severity: 'HIGH' as RiskSeverity,
          score: expenseRatio * 100,
          description: 'Los gastos representan más del 75% de los ingresos.',
          recommendation: 'Revise y optimice los gastos operativos.',
        });
      }
    }

    // Check for cash flow risk (recurring expenses vs revenue)
    const recurringExpenses = await this.prisma.expense.aggregate({
      where: { companyId, isRecurring: true },
      _sum: { amount: true },
    });

    const recurringAmount = recurringExpenses._sum.amount?.toNumber() || 0;
    
    if (last30 > 0 && recurringAmount > last30 * 0.5) {
      risks.push({
        companyId,
        type: 'CASH_FLOW' as RiskType,
        severity: 'MEDIUM' as RiskSeverity,
        score: (recurringAmount / last30) * 100,
        description: 'Los gastos recurrentes son más del 50% de los ingresos mensuales.',
        recommendation: 'Revise sus gastos fijos mensuales. Considere reducir suscripciones o servicios no esenciales.',
      });
    }

    // Save risks to database
    for (const risk of risks) {
      await this.prisma.riskAssessment.create({ data: risk });
    }
  }

  private getRiskWeight(type: RiskType): number {
    switch (type) {
      case 'SALES_DECLINE':
        return 1.5;
      case 'CONCENTRATION':
        return 1.0;
      case 'EXPENSE':
        return 1.2;
      case 'CASH_FLOW':
        return 0.8;
      default:
        return 1.0;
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

