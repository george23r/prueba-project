import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PredictionPeriod } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class PredictionsService {
  constructor(private prisma: PrismaService) {}

  async getSalesPredictions(companyId: string, userId: string, period: PredictionPeriod = 'MONTH') {
    await this.verifyCompanyOwnership(companyId, userId);

    // Get historical sales data
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const sales = await this.prisma.sale.findMany({
      where: {
        companyId,
        date: { gte: ninetyDaysAgo },
      },
      select: {
        date: true,
        totalPrice: true,
      },
      orderBy: { date: 'asc' },
    });

    if (sales.length < 7) {
      return {
        message: 'Insufficient data for predictions. Need at least 7 days of sales data.',
        predictions: [],
      };
    }

    // Simple moving average prediction
    const avgDailySales = this.calculateAverageDailySales(sales);
    const trend = this.calculateTrend(sales);
    
    // Calculate days to predict
    let daysToPredict: number;
    switch (period) {
      case 'WEEK':
        daysToPredict = 7;
        break;
      case 'MONTH':
        daysToPredict = 30;
        break;
      case 'QUARTER':
        daysToPredict = 90;
        break;
      default:
        daysToPredict = 30;
    }

    // Generate predictions
    const predictions = this.buildPredictions(sales, avgDailySales, trend, daysToPredict);
    
    // Calculate growth probability
    const last30DaysAvg = this.getLastPeriodAverage(sales, 30);
    const next30DaysPredicted = predictions.slice(0, 30).reduce((sum, p) => sum + p.predictedValue, 0);
    
    // Safely calculate growth probability, handling edge cases
    let growthProbability = 0;
    if (last30DaysAvg > 0 && next30DaysPredicted > 0 && isFinite(last30DaysAvg) && isFinite(next30DaysPredicted)) {
      growthProbability = ((next30DaysPredicted - last30DaysAvg) / last30DaysAvg) * 100;
    }
    
    // Ensure values are valid numbers
    growthProbability = isFinite(growthProbability) ? growthProbability : 0;

    // Save prediction to database
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + daysToPredict);

    const totalPredictedValue = predictions.reduce((sum, p) => sum + p.predictedValue, 0);
    const safeTotalPredicted = isFinite(totalPredictedValue) ? totalPredictedValue : 0;
    const safeGrowthProbability = isFinite(growthProbability) ? growthProbability : 0;

    // Clamp values to fit in database precision
    // confidence: Decimal(5,2) -> max 999.99
    // probability: Decimal(5,2) -> max 999.99 or min -999.99
    const clampedConfidence = Math.min(999.99, Math.max(-999.99, 75));
    const clampedProbability = Math.min(999.99, Math.max(-999.99, safeGrowthProbability));

    const savedPrediction = await this.prisma.prediction.create({
      data: {
        companyId,
        type: 'SALES',
        predictedValue: safeTotalPredicted,
        confidence: clampedConfidence,
        period,
        startDate,
        endDate,
        probability: clampedProbability,
      },
    });

    return {
      prediction: savedPrediction,
      dailyPredictions: predictions,
      growthProbability: Number(growthProbability.toFixed(2)),
      alert: growthProbability < -10 
        ? 'Alerta: Se predice una caída significativa en las ventas para los próximos 30 días.'
        : null,
    };
  }

  async getDemandPredictions(companyId: string, userId: string, productId?: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Get product sales history using SaleItem
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const sales = await this.prisma.sale.findMany({
      where: {
        companyId,
        date: { gte: ninetyDaysAgo },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    // Group by product from SaleItem
    const byProduct: Record<string, number[]> = {};
    for (const sale of sales) {
      for (const item of sale.items) {
        if (!productId || item.productId === productId) {
          if (!byProduct[item.productId]) {
            byProduct[item.productId] = [];
          }
          byProduct[item.productId].push(item.quantity);
        }
      }
    }

    const predictions: any[] = [];

    for (const [prodId, quantities] of Object.entries(byProduct)) {
      if (quantities.length >= 7) {
        const avgQuantity = quantities.reduce((a, b) => a + b, 0) / quantities.length;
        const trend = this.calculateSimpleTrend(quantities);
        
        predictions.push({
          productId: prodId,
          avgDailyDemand: Number(avgQuantity.toFixed(2)),
          trend: trend > 0 ? 'increasing' : trend < 0 ? 'decreasing' : 'stable',
          predictedNext30Days: Number((avgQuantity * 30 * (1 + trend / 100)).toFixed(0)),
        });
      }
    }

    return predictions;
  }

  async generatePredictions(companyId: string, userId: string, period: PredictionPeriod = 'MONTH') {
    return this.getSalesPredictions(companyId, userId, period);
  }

  private calculateAverageDailySales(sales: any[]): number {
    if (sales.length === 0) return 0;
    
    const total = sales.reduce((sum, s) => sum + (s.totalPrice?.toNumber() || 0), 0);
    return total / sales.length;
  }

  private calculateTrend(sales: any[]): number {
    if (sales.length < 2) return 0;

    // Split into two halves
    const mid = Math.floor(sales.length / 2);
    const firstHalf = sales.slice(0, mid);
    const secondHalf = sales.slice(mid);

    const firstAvg = firstHalf.reduce((sum, s) => sum + (s.totalPrice?.toNumber() || 0), 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, s) => sum + (s.totalPrice?.toNumber() || 0), 0) / secondHalf.length;

    if (firstAvg === 0) return 0;
    return ((secondAvg - firstAvg) / firstAvg) * 100;
  }

  private calculateSimpleTrend(data: number[]): number {
    if (data.length < 2) return 0;

    const mid = Math.floor(data.length / 2);
    const firstHalf = data.slice(0, mid);
    const secondHalf = data.slice(mid);

    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

    if (firstAvg === 0) return 0;
    return ((secondAvg - firstAvg) / firstAvg) * 100;
  }

  private getLastPeriodAverage(sales: any[], days: number): number {
    const now = new Date();
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    
    const relevantSales = sales.filter(s => new Date(s.date) >= startDate);
    if (relevantSales.length === 0) return 0;
    
    return relevantSales.reduce((sum, s) => sum + (s.totalPrice?.toNumber() || 0), 0) / relevantSales.length;
  }

  private buildPredictions(
    sales: any[], 
    avgDaily: number, 
    trend: number, 
    days: number
  ): any[] {
    const predictions: any[] = [];
    const now = new Date();

    for (let i = 1; i <= days; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() + i);

      // Apply trend with dampening factor
      const trendFactor = 1 + (trend / 100) * (i / days) * 0.5;
      const predictedValue = avgDaily * trendFactor;

      // Add some variance
      const variance = (Math.random() - 0.5) * avgDaily * 0.1;

      predictions.push({
        date: date.toISOString().split('T')[0],
        predictedValue: Number((predictedValue + variance).toFixed(2)),
        confidence: Math.max(50, 85 - i * 0.3), // Decreasing confidence over time
      });
    }

    return predictions;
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

