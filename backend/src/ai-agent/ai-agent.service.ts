import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InsightType, InsightCategory } from '@prisma/client';

// Configuración de Ollama
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

export interface AnalysisContext {
  companyId: string;
  companyName: string;
  industry: string;
  currency: string;
  salesData: SalesSummary;
  expenseData: ExpenseSummary;
  productData: ProductSummary;
  predictionData: PredictionSummary;
  riskData: RiskSummary;
}

export interface SalesSummary {
  totalRevenue: number;
  monthlyRevenue: number[];
  growthPercent: number;
  topProducts: Array<{
    name: string;
    revenue: number;
    quantity: number;
  }>;
  channels: Record<string, number>;
  averageTicket: number;
  transactionCount: number;
}

interface ExpenseSummary {
  totalExpenses: number;
  byCategory: Record<string, number>;
  recurringTotal: number;
  expenseRatio: number;
}

interface ProductSummary {
  totalProducts: number;
  lowStockCount: number;
  topSelling: Array<{
    name: string;
    sales: number;
  }>;
}

interface PredictionSummary {
  next30Days: number;
  growthProbability: number;
  confidence: number;
}

interface RiskSummary {
  healthScore: number;
  criticalRisks: number;
  mainRisks: string[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

@Injectable()
export class AiAgentService {
  private readonly logger = new Logger(AiAgentService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Verificar si Ollama está disponible
   */
  private async checkOllamaAvailability(): Promise<boolean> {
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      return response.ok;
    } catch (error) {
      this.logger.warn('Ollama no está disponible, usando respuestas basadas en reglas');
      return false;
    }
  }

  /**
   * Generar respuesta usando Ollama con Mistral
   */
  private async generateWithOllama(prompt: string): Promise<string> {
    try {
      const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: OLLAMA_MODEL,
          prompt: prompt,
          stream: false,
        }),
      });

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status}`);
      }

      const data = await response.json() as { response: string };
      return data.response;
    } catch (error) {
      this.logger.error(`Error calling Ollama: ${error}`);
      throw error;
    }
  }

  /**
   * Análisis completo de datos de la empresa
   */
  async analyzeData(companyId: string, userId: string): Promise<AnalysisContext> {
    await this.verifyCompanyOwnership(companyId, userId);

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    const [
      salesData,
      expenseData,
      productData,
      predictionData,
      riskData,
    ] = await Promise.all([
      this.getSalesSummary(companyId),
      this.getExpenseSummary(companyId),
      this.getProductSummary(companyId),
      this.getPredictionSummary(companyId),
      this.getRiskSummary(companyId),
    ]);

    return {
      companyId,
      companyName: company?.name || 'Unknown',
      industry: company?.industry || 'OTHER',
      currency: company?.currency || 'USD',
      salesData,
      expenseData,
      productData,
      predictionData,
      riskData,
    };
  }

  /**
   * Generar insights inteligentes usando análisis de IA
   * @deprecated Ya no se generan insights. Usar alertas en su lugar.
   */
  async generateSmartInsights(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Ya no se generan insights - retornar array vacío
    // Los análisis ahora se hacen a través del sistema de alertas
    return {
      insights: [],
      summary: {
        total: 0,
        alerts: 0,
        warnings: 0,
        opportunities: 0,
        info: 0,
      },
      context: {
        companyName: '',
        currency: 'USD',
      },
      message: 'Los insights han sido reemplazados por alertas inteligentes',
    };
  }

  /**
   * Responder preguntas sobre los datos del negocio usando Ollama (Mistral)
   */
  async answerQuestion(companyId: string, userId: string, question: string): Promise<{
    answer: string;
    relevantData?: any;
    source: 'ollama' | 'rules';
  }> {
    await this.verifyCompanyOwnership(companyId, userId);

    const context = await this.analyzeData(companyId, userId);
    const ollamaAvailable = await this.checkOllamaAvailability();

    // Si Ollama está disponible, usar Mistral
    if (ollamaAvailable) {
      try {
        const prompt = this.buildPrompt(context, question);
        const aiAnswer = await this.generateWithOllama(prompt);
        
        return {
          answer: aiAnswer,
          relevantData: context,
          source: 'ollama',
        };
      } catch (error) {
        this.logger.warn('Error usando Ollama, cayendo a respuestas basadas en reglas');
      }
    }

    // Fallback: respuestas basadas en reglas
    const { answer, relevantData } = this.generateRuleBasedAnswer(context, question);
    
    return {
      answer,
      relevantData,
      source: 'rules',
    };
  }

  /**
   * Construir prompt para Ollama con los datos del negocio
   */
  private buildPrompt(context: AnalysisContext, question: string): string {
    const dataSummary = `
Datos del negocio "${context.companyName}":
- Industria: ${context.industry}
- Moneda: ${context.currency}

VENTAS (últimos 30 días):
- Ingresos totales: ${context.currency} ${context.salesData.totalRevenue.toFixed(2)}
- Crecimiento: ${context.salesData.growthPercent.toFixed(1)}%
- Transacciones: ${context.salesData.transactionCount}
- Ticket promedio: ${context.currency} ${context.salesData.averageTicket.toFixed(2)}
- Productos más vendidos: ${context.salesData.topProducts.slice(0, 3).map(p => p.name).join(', ')}

GASTOS (últimos 30 días):
- Total: ${context.currency} ${context.expenseData.totalExpenses.toFixed(2)}
- Ratio gastos/ingresos: ${(context.expenseData.expenseRatio * 100).toFixed(1)}%
- Por categoría: ${Object.entries(context.expenseData.byCategory).map(([k, v]) => `${k}: ${context.currency} ${v.toFixed(2)}`).join(', ')}

INVENTARIO:
- Total productos: ${context.productData.totalProducts}
- Productos con stock bajo: ${context.productData.lowStockCount}

PREDICCIONES (próximos 30 días):
- Ventas proyectadas: ${context.currency} ${context.predictionData.next30Days.toFixed(2)}
- Probabilidad de crecimiento: ${context.predictionData.growthProbability.toFixed(1)}%
- Confianza: ${context.predictionData.confidence.toFixed(0)}%

SALUD DEL NEGOCIO:
- Health Score: ${context.riskData.healthScore.toFixed(0)}/100
- Riesgos críticos: ${context.riskData.criticalRisks}
`;

    return `
Eres un asistente de negocios especializado en análisis de datos empresariales. 
Tu rol es ayudar a los empresarios a entender sus métricas y tomar mejores decisiones.

${dataSummary}

El usuario pregunta: "${question}"

Responde de manera clara, concisa y útil. Usa emojis cuando sea apropiado para hacer la respuesta más visual.
Si no tienes suficiente información para responder, indica que necesitas más datos.
Si la pregunta no está relacionada con el negocio, redirige amablemente hacia temas de negocios.
`;
  }

  /**
   * Generar respuesta basada en reglas (fallback)
   */
  private generateRuleBasedAnswer(context: AnalysisContext, question: string): { answer: string; relevantData: any } {
    const questionLower = question.toLowerCase();
    let answer = '';
    let relevantData: any = null;

    // Preguntas sobre ventas
    if (questionLower.includes('venta') || questionLower.includes('ingreso')) {
      if (questionLower.includes('cuánto') || questionLower.includes('cuantas') || questionLower.includes('total')) {
        answer = `Tu negocio ha generado un total de ${context.currency} ${context.salesData.totalRevenue.toFixed(2)} en ventas. En los últimos 30 días, los ingresos fueron de ${context.currency} ${context.salesData.monthlyRevenue[context.salesData.monthlyRevenue.length - 1]?.toFixed(2) || 0}.`;
        relevantData = { totalRevenue: context.salesData.totalRevenue };
      } else if (questionLower.includes('crecimient') || questionLower.includes('aument') || questionLower.includes('baj')) {
        answer = `El crecimiento de tus ventas es del ${context.salesData.growthPercent.toFixed(1)}% comparado con el período anterior. ${context.salesData.growthPercent >= 0 ? '¡Buenas noticias!' : 'Hay una disminución que merece análisis.'}`;
        relevantData = { growthPercent: context.salesData.growthPercent };
      } else if (questionLower.includes('producto') || questionLower.includes('más vend')) {
        const topProducts = context.salesData.topProducts.slice(0, 5).map((p, i) => `${i + 1}. ${p.name}: ${context.currency} ${p.revenue.toFixed(2)}`).join('\n');
        answer = `Tus productos más vendidos son:\n${topProducts}`;
        relevantData = { topProducts: context.salesData.topProducts };
      }
    }

    // Preguntas sobre gastos
    else if (questionLower.includes('gasto') || questionLower.includes('costo')) {
      if (questionLower.includes('cuánto') || questionLower.includes('total')) {
        answer = `Los gastos totales son ${context.currency} ${context.expenseData.totalExpenses.toFixed(2)}. Esto representa el ${(context.expenseData.expenseRatio * 100).toFixed(1)}% de tus ingresos.`;
        relevantData = { totalExpenses: context.expenseData.totalExpenses, expenseRatio: context.expenseData.expenseRatio };
      } else if (questionLower.includes('categoría') || questionLower.includes('mayor')) {
        const categories = Object.entries(context.expenseData.byCategory)
          .sort((a, b) => b[1] - a[1])
          .map(([cat, amount]) => `${cat}: ${context.currency} ${amount.toFixed(2)}`)
          .join('\n');
        answer = `Tus gastos por categoría son:\n${categories}`;
        relevantData = { byCategory: context.expenseData.byCategory };
      }
    }

    // Preguntas sobre inventario
    else if (questionLower.includes('inventario') || questionLower.includes('stock') || questionLower.includes('producto')) {
      if (questionLower.includes('bajo') || questionLower.includes('falta')) {
        answer = `Tienes ${context.productData.lowStockCount} productos con stock bajo. ${context.productData.lowStockCount > 0 ? 'Te recomiendo reordenar pronto para evitar pérdida de ventas.' : 'Tu inventario está en buen estado.'}`;
        relevantData = { lowStockCount: context.productData.lowStockCount };
      } else {
        answer = `Tienes ${context.productData.totalProducts} productos en tu inventario.`;
        relevantData = { totalProducts: context.productData.totalProducts };
      }
    }

    // Preguntas sobre predicciones
    else if (questionLower.includes('predic') || questionLower.includes('pronostic') || questionLower.includes('futuro')) {
      answer = `Para los próximos 30 días, la predicción de ventas es ${context.currency} ${context.predictionData.next30Days.toFixed(2)}. ${context.predictionData.growthProbability >= 0 ? `Se espera un crecimiento del ${context.predictionData.growthProbability.toFixed(1)}%.` : `Se espera una disminución del ${Math.abs(context.predictionData.growthProbability).toFixed(1)}%.`} La confianza de esta predicción es del ${context.predictionData.confidence.toFixed(0)}%.`;
      relevantData = context.predictionData;
    }

    // Preguntas sobre riesgos
    else if (questionLower.includes('riesgo') || questionLower.includes('salud') || questionLower.includes('health')) {
      answer = `Tu Business Health Score es ${context.riskData.healthScore.toFixed(0)}/100. ${context.riskData.healthScore >= 75 ? '¡Excelente! Tu negocio está saludable.' : context.riskData.healthScore >= 50 ? 'Hay algunas áreas que necesitan atención.' : 'Hay riesgos significativos que requieren acción inmediata.'} ${context.riskData.mainRisks.length > 0 ? `\nPrincipales riesgos: ${context.riskData.mainRisks.join(', ')}` : ''}`;
      relevantData = context.riskData;
    }

    // Preguntas sobre recomendaciones
    else if (questionLower.includes('recomend') || questionLower.includes('suger') || questionLower.includes('aconsej')) {
      const recommendations = this.generateRecommendations(context);
      answer = `Aquí tienes mis recomendaciones:\n\n${recommendations.join('\n\n')}`;
      relevantData = { recommendations };
    }

    // Pregunta genérica - dar resumen
    else {
      answer = this.generateSummary(context);
      relevantData = context;
    }

    return { answer, relevantData };
  }

  /**
   * Generar reporte estructurado
   */
  async generateReport(companyId: string, userId: string, reportType: 'executive' | 'sales' | 'financial' | 'risk') {
    await this.verifyCompanyOwnership(companyId, userId);

    const context = await this.analyzeData(companyId, userId);

    let report = {
      title: '',
      sections: [] as Array<{ title: string; content: string }>,
      generatedAt: new Date(),
    };

    switch (reportType) {
      case 'executive':
        report.title = 'Reporte Ejecutivo';
        report.sections = [
          {
            title: 'Resumen Financiero',
            content: `Ingresos Totales: ${context.currency} ${context.salesData.totalRevenue.toFixed(2)}\nGastos Totales: ${context.currency} ${context.expenseData.totalExpenses.toFixed(2)}\nMargen: ${context.currency} ${(context.salesData.totalRevenue - context.expenseData.totalExpenses).toFixed(2)}`,
          },
          {
            title: 'Indicadores Clave',
            content: `Crecimiento: ${context.salesData.growthPercent}%\nTicket Promedio: ${context.currency} ${context.salesData.averageTicket.toFixed(2)}\nHealth Score: ${context.riskData.healthScore.toFixed(0)}/100`,
          },
          {
            title: 'Productos Destacados',
            content: context.salesData.topProducts.slice(0, 3).map((p, i) => `${i + 1}. ${p.name}`).join('\n'),
          },
          {
            title: 'Riesgos Principales',
            content: context.riskData.mainRisks.length > 0 ? context.riskData.mainRisks.join('\n') : 'No hay riesgos significativos',
          },
        ];
        break;

      case 'sales':
        report.title = 'Reporte de Ventas';
        report.sections = [
          {
            title: 'Resumen de Ventas',
            content: `Ingresos: ${context.currency} ${context.salesData.totalRevenue.toFixed(2)}\nTransacciones: ${context.salesData.transactionCount}\nTicket Promedio: ${context.currency} ${context.salesData.averageTicket.toFixed(2)}`,
          },
          {
            title: 'Tendencia',
            content: `Crecimiento: ${context.salesData.growthPercent}%`,
          },
          {
            title: 'Productos Más Vendidos',
            content: context.salesData.topProducts.map((p, i) => `${i + 1}. ${p.name}: ${context.currency} ${p.revenue.toFixed(2)} (${p.quantity} unidades)`).join('\n'),
          },
          {
            title: 'Canal de Ventas',
            content: Object.entries(context.salesData.channels).map(([ch, val]) => `${ch}: ${context.currency} ${val.toFixed(2)}`).join('\n'),
          },
        ];
        break;

      case 'financial':
        report.title = 'Reporte Financiero';
        report.sections = [
          {
            title: 'Estado de Resultados',
            content: `Ingresos: ${context.currency} ${context.salesData.totalRevenue.toFixed(2)}\nGastos: ${context.currency} ${context.expenseData.totalExpenses.toFixed(2)}\nBeneficio Neto: ${context.currency} ${(context.salesData.totalRevenue - context.expenseData.totalExpenses).toFixed(2)}`,
          },
          {
            title: 'Análisis de Gastos',
            content: `Ratio Gastos/Ingresos: ${(context.expenseData.expenseRatio * 100).toFixed(1)}%\nGastos Recurrentes: ${context.currency} ${context.expenseData.recurringTotal.toFixed(2)}`,
          },
          {
            title: 'Detalle por Categoría',
            content: Object.entries(context.expenseData.byCategory).map(([cat, amt]) => `${cat}: ${context.currency} ${amt.toFixed(2)}`).join('\n'),
          },
        ];
        break;

      case 'risk':
        report.title = 'Reporte de Riesgos';
        report.sections = [
          {
            title: 'Health Score',
            content: `${context.riskData.healthScore.toFixed(0)}/100 - ${this.getHealthStatus(context.riskData.healthScore)}`,
          },
          {
            title: 'Resumen de Riesgos',
            content: `Riesgos Críticos: ${context.riskData.criticalRisks}`,
          },
          {
            title: 'Factores de Riesgo',
            content: context.riskData.mainRisks.length > 0 ? context.riskData.mainRisks.join('\n') : 'No hay factores de riesgo significativos',
          },
        ];
        break;
    }

    return report;
  }

  // ==================== MÉTODOS AUXILIARES ====================

  private async getSalesSummary(companyId: string): Promise<SalesSummary> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const sales = await this.prisma.sale.findMany({
      where: { companyId },
      include: {
        items: {
          include: { product: true },
        },
      },
      orderBy: { date: 'asc' },
    });

    const last30Days = sales.filter(s => new Date(s.date) >= thirtyDaysAgo);
    const previous30Days = sales.filter(s => {
      const date = new Date(s.date);
      return date >= sixtyDaysAgo && date < thirtyDaysAgo;
    });

    const last30Revenue = last30Days.reduce((sum, s) => sum + (s.totalPrice.toNumber() || 0), 0);
    const prev30Revenue = previous30Days.reduce((sum, s) => sum + (s.totalPrice.toNumber() || 0), 0);

    const growthPercent = prev30Revenue > 0 
      ? ((last30Revenue - prev30Revenue) / prev30Revenue) * 100 
      : 0;

    const monthlyRevenue: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      const monthSales = sales.filter(s => {
        const date = new Date(s.date);
        return date >= monthStart && date <= monthEnd;
      });
      monthlyRevenue.push(monthSales.reduce((sum, s) => sum + (s.totalPrice.toNumber() || 0), 0));
    }

    const productRevenue: Record<string, { revenue: number; quantity: number; name: string }> = {};
    for (const sale of sales) {
      for (const item of sale.items) {
        if (!productRevenue[item.productId]) {
          productRevenue[item.productId] = { revenue: 0, quantity: 0, name: item.product?.name || 'Unknown' };
        }
        productRevenue[item.productId].revenue += item.totalPrice.toNumber();
        productRevenue[item.productId].quantity += item.quantity;
      }
    }

    const topProducts = Object.entries(productRevenue)
      .map(([_, data]) => ({
        name: data.name,
        revenue: data.revenue,
        quantity: data.quantity,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const channels: Record<string, number> = {};
    for (const sale of last30Days) {
      if (!channels[sale.channel]) channels[sale.channel] = 0;
      channels[sale.channel] += sale.totalPrice.toNumber();
    }

    const averageTicket = last30Days.length > 0 ? last30Revenue / last30Days.length : 0;

    return {
      totalRevenue: last30Revenue,
      monthlyRevenue,
      growthPercent,
      topProducts,
      channels,
      averageTicket,
      transactionCount: last30Days.length,
    };
  }

  private async getExpenseSummary(companyId: string): Promise<ExpenseSummary> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const expenses = await this.prisma.expense.findMany({
      where: { companyId, date: { gte: thirtyDaysAgo } },
    });

    const byCategory: Record<string, number> = {};
    let recurringTotal = 0;
    let totalExpenses = 0;

    for (const expense of expenses) {
      const amount = expense.amount.toNumber();
      if (!byCategory[expense.category]) byCategory[expense.category] = 0;
      byCategory[expense.category] += amount;
      if (expense.isRecurring) recurringTotal += amount;
      totalExpenses += amount;
    }

    const sales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const revenue = sales._sum.totalPrice?.toNumber() || 0;
    const expenseRatio = revenue > 0 ? totalExpenses / revenue : 0;

    return {
      totalExpenses,
      byCategory,
      recurringTotal,
      expenseRatio,
    };
  }

  private async getProductSummary(companyId: string): Promise<ProductSummary> {
    const products = await this.prisma.product.findMany({ where: { companyId } });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sales = await this.prisma.sale.findMany({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      include: { items: true },
    });

    const productSales: Record<string, number> = {};
    for (const sale of sales) {
      for (const item of sale.items) {
        if (!productSales[item.productId]) productSales[item.productId] = 0;
        productSales[item.productId] += item.quantity;
      }
    }

    const lowStockCount = products.filter(p => p.currentStock <= (p.minStock || 10)).length;

    const topSelling = products
      .map(p => ({ name: p.name, sales: productSales[p.id] || 0 }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5);

    return {
      totalProducts: products.length,
      lowStockCount,
      topSelling,
    };
  }

  private async getPredictionSummary(companyId: string): Promise<PredictionSummary> {
    const prediction = await this.prisma.prediction.findFirst({
      where: { companyId },
      orderBy: { createdAt: 'desc' },
    });

    if (!prediction) {
      return {
        next30Days: 0,
        growthProbability: 0,
        confidence: 0,
      };
    }

    return {
      next30Days: prediction.predictedValue.toNumber(),
      growthProbability: prediction.probability?.toNumber() || 0,
      confidence: prediction.confidence?.toNumber() || 0,
    };
  }

  private async getRiskSummary(companyId: string): Promise<RiskSummary> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    const risks = await this.prisma.riskAssessment.findMany({
      where: { companyId },
    });

    const criticalRisks = risks.filter(r => r.severity === 'CRITICAL' || r.severity === 'HIGH').length;
    const mainRisks = risks.map(r => r.description);

    return {
      healthScore: company?.businessHealthScore?.toNumber() || 100,
      criticalRisks,
      mainRisks,
    };
  }

  private calculateTrend(data: number[]): number {
    if (data.length < 2) return 0;
    const firstHalf = data.slice(0, Math.floor(data.length / 2));
    const secondHalf = data.slice(Math.floor(data.length / 2));
    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    if (firstAvg === 0) return 0;
    return ((secondAvg - firstAvg) / firstAvg) * 100;
  }

  private detectSeasonality(data: number[]): { hasPattern: boolean; bestMonths: string[] } {
    if (data.length < 6) return { hasPattern: false, bestMonths: [] };
    
    const avg = data.reduce((a, b) => a + b, 0) / data.length;
    const highMonths = data
      .map((v, i) => ({ value: v, month: i }))
      .filter(d => d.value > avg * 1.2)
      .map(d => {
        const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        return months[d.month % 12];
      });

    return {
      hasPattern: highMonths.length > 0,
      bestMonths: highMonths,
    };
  }

  private getIndustryBenchmark(industry: string): { minTicket: number } {
    const benchmarks: Record<string, number> = {
      RETAIL: 25,
      WHOLESALE: 100,
      MANUFACTURING: 500,
      SERVICES: 75,
      FOOD_BEVERAGE: 15,
      HEALTHCARE: 50,
      TECHNOLOGY: 200,
      EDUCATION: 30,
      REAL_ESTATE: 500,
      OTHER: 50,
    };
    return { minTicket: benchmarks[industry] || 50 };
  }

  private getHealthStatus(score: number): string {
    if (score >= 90) return 'Excelente';
    if (score >= 75) return 'Bueno';
    if (score >= 50) return 'Regular';
    if (score >= 25) return 'Bajo';
    return 'Crítico';
  }

  private generateSummary(context: AnalysisContext): string {
    return `
Resumen de tu negocio: ${context.companyName}

📊 VENTAS:
- Ingresos últimos 30 días: ${context.currency} ${context.salesData.totalRevenue.toFixed(2)}
- Crecimiento: ${context.salesData.growthPercent.toFixed(1)}%
- Transacciones: ${context.salesData.transactionCount}

💰 GASTOS:
- Total: ${context.currency} ${context.expenseData.totalExpenses.toFixed(2)}
- Ratio: ${(context.expenseData.expenseRatio * 100).toFixed(1)}% de ingresos

📦 INVENTARIO:
- Productos: ${context.productData.totalProducts}
- Stock bajo: ${context.productData.lowStockCount}

🎯 SALUD DEL NEGOCIO:
- Health Score: ${context.riskData.healthScore.toFixed(0)}/100
`.trim();
  }

  private generateRecommendations(context: AnalysisContext): string[] {
    const recommendations: string[] = [];

    if (context.salesData.growthPercent < 0) {
      recommendations.push('💡 Considera lanzar promociones o campañas de marketing para recuperar el crecimiento.');
    }

    if (context.expenseData.expenseRatio > 0.7) {
      recommendations.push('💡 Revisa tus gastos fijos y busca áreas donde puedas optimizar costos.');
    }

    if (context.productData.lowStockCount > 0) {
      recommendations.push('💡 Repón el stock de los productos con baja existencia para evitar perder ventas.');
    }

    if (context.riskData.healthScore < 75) {
      recommendations.push('💡 Atiende los riesgos identificados para mejorar la salud de tu negocio.');
    }

    if (context.predictionData.growthProbability < 0) {
      recommendations.push('💡 Las predicciones indican posible disminución. Prepara estrategias preventivas.');
    }

    if (recommendations.length === 0) {
      recommendations.push('🎉 ¡Tu negocio va muy bien! Continúa con las actuales estrategias.');
    }

    return recommendations;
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
