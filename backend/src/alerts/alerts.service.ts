import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RiskSeverity, AlertStatus, AlertType } from '@prisma/client';

// Configuración de Ollama
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

export interface AlertAnalysis {
  companyId: string;
  alertsGenerated: number;
  alerts: AlertResult[];
}

export interface AlertResult {
  id?: string;
  type: string;
  severity: RiskSeverity;
  title: string;
  message: string;
  metric?: number;
  threshold?: number;
  relatedId?: string;
  relatedType?: string;
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Obtener todas las alertas de una empresa
   */
  async getAlerts(companyId: string, userId: string, filters?: {
    status?: string;
    severity?: RiskSeverity;
    type?: string;
    limit?: number;
  }) {
    await this.verifyCompanyOwnership(companyId, userId);

    const where: any = { companyId };

    if (filters?.status) {
      where.status = filters.status;
    }
    if (filters?.severity) {
      where.severity = filters.severity;
    }
    if (filters?.type) {
      where.type = filters.type;
    }

    return this.prisma.alert.findMany({
      where,
      orderBy: [
        { severity: 'asc' },
        { triggeredAt: 'desc' },
      ],
      take: filters?.limit || 50,
    });
  }

  /**
   * Obtener alertas no leídas
   */
  async getUnreadAlerts(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.alert.findMany({
      where: {
        companyId,
        status: AlertStatus.ACTIVE,
      },
      orderBy: { triggeredAt: 'desc' },
    });
  }

  /**
   * Obtener conteo de alertas por severidad
   */
  async getAlertSummary(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const [total, active, critical, high, medium, low] = await Promise.all([
      this.prisma.alert.count({ where: { companyId } }),
      this.prisma.alert.count({ where: { companyId, status: AlertStatus.ACTIVE } }),
      this.prisma.alert.count({ where: { companyId, severity: RiskSeverity.CRITICAL, status: AlertStatus.ACTIVE } }),
      this.prisma.alert.count({ where: { companyId, severity: RiskSeverity.HIGH, status: AlertStatus.ACTIVE } }),
      this.prisma.alert.count({ where: { companyId, severity: RiskSeverity.MEDIUM, status: AlertStatus.ACTIVE } }),
      this.prisma.alert.count({ where: { companyId, severity: RiskSeverity.LOW, status: AlertStatus.ACTIVE } }),
    ]);

    return {
      total,
      active,
      critical,
      high,
      medium,
      low,
    };
  }

  /**
   * Marcar alerta como leída
   */
  async acknowledgeAlert(alertId: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const alert = await this.prisma.alert.findFirst({
      where: { id: alertId, companyId },
    });

    if (!alert) {
      throw new ForbiddenException('Alert not found');
    }

    return this.prisma.alert.update({
      where: { id: alertId },
      data: { status: AlertStatus.ACKNOWLEDGED },
    });
  }

  /**
   * Resolver alerta
   */
  async resolveAlert(alertId: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const alert = await this.prisma.alert.findFirst({
      where: { id: alertId, companyId },
    });

    if (!alert) {
      throw new ForbiddenException('Alert not found');
    }

    return this.prisma.alert.update({
      where: { id: alertId },
      data: {
        status: AlertStatus.RESOLVED,
        resolvedAt: new Date(),
      },
    });
  }

  /**
   * Descartar alerta
   */
  async dismissAlert(alertId: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const alert = await this.prisma.alert.findFirst({
      where: { id: alertId, companyId },
    });

    if (!alert) {
      throw new ForbiddenException('Alert not found');
    }

    return this.prisma.alert.update({
      where: { id: alertId },
      data: { status: AlertStatus.DISMISSED },
    });
  }

  /**
   * Eliminar todas las alertas de una empresa
   */
  async deleteAllAlerts(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.alert.deleteMany({
      where: { companyId },
    });
  }

  /**
   * Ejecutar análisis completo de alertas para una empresa
   * Este método se puede llamar desde un cron job
   */
  async analyzeCompany(companyId: string, userId?: string): Promise<AlertAnalysis> {
    if (userId) {
      await this.verifyCompanyOwnership(companyId, userId);
    }

    this.logger.log(`Starting alert analysis for company: ${companyId}`);

    const alerts: AlertResult[] = [];

    const inventoryAlerts = await this.checkLowInventory(companyId);
    alerts.push(...inventoryAlerts);

    const salesAlerts = await this.checkSalesDrop(companyId);
    alerts.push(...salesAlerts);

    const expenseAlerts = await this.checkExpenseSpike(companyId);
    alerts.push(...expenseAlerts);

    const cashFlowAlerts = await this.checkCashFlowRisk(companyId);
    alerts.push(...cashFlowAlerts);

    const profitAlerts = await this.checkProfitTrend(companyId);
    alerts.push(...profitAlerts);

    const savedAlerts = await this.saveAlerts(companyId, alerts);

    this.logger.log(`Alert analysis complete. Generated ${savedAlerts.length} alerts for company: ${companyId}`);

    return {
      companyId,
      alertsGenerated: savedAlerts.length,
      alerts: savedAlerts,
    };
  }

  private async checkLowInventory(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];

    const lowStockProducts = await this.prisma.product.findMany({
      where: {
        companyId,
        currentStock: { lte: 10 },
      },
    });

    for (const product of lowStockProducts) {
      const severity = product.currentStock <= 3 ? RiskSeverity.CRITICAL :
        product.currentStock <= 5 ? RiskSeverity.HIGH :
          RiskSeverity.MEDIUM;

      alerts.push({
        type: AlertType.LOW_INVENTORY,
        severity,
        title: `Stock Bajo: ${product.name}`,
        message: `El producto "${product.name}" tiene solo ${product.currentStock} unidades en stock. Mínimo recomendado: ${product.minStock}.`,
        metric: product.currentStock,
        threshold: product.minStock,
        relatedId: product.id,
        relatedType: 'product',
      });
    }

    return alerts;
  }

  private async checkSalesDrop(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const last30Days = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const previous30Days = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo },
      },
      _sum: { totalPrice: true },
    });

    const last30 = last30Days._sum.totalPrice?.toNumber() || 0;
    const prev30 = previous30Days._sum.totalPrice?.toNumber() || 0;

    if (prev30 > 0) {
      const dropPercent = ((prev30 - last30) / prev30) * 100;

      if (dropPercent > 20) {
        alerts.push({
          type: AlertType.SALES_DROP,
          severity: dropPercent > 40 ? RiskSeverity.CRITICAL : RiskSeverity.HIGH,
          title: 'Caída Significativa en Ventas',
          message: `Las ventas han caído un ${dropPercent.toFixed(1)}% comparado con el período anterior.`,
          metric: last30,
          threshold: prev30 * 0.8,
        });
      }
    }

    return alerts;
  }

  private async checkExpenseSpike(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    const currentExpenses = await this.prisma.expense.groupBy({
      by: ['category'],
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const previousExpenses = await this.prisma.expense.groupBy({
      by: ['category'],
      where: { companyId, date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const prevByCategory: Record<string, number> = {};
    for (const exp of previousExpenses) {
      prevByCategory[exp.category] = exp._sum.amount?.toNumber() || 0;
    }

    for (const current of currentExpenses) {
      const currentAmount = current._sum.amount?.toNumber() || 0;
      const prevAmount = prevByCategory[current.category] || 0;

      if (prevAmount > 0 && currentAmount > prevAmount * 1.5) {
        const increasePercent = ((currentAmount - prevAmount) / prevAmount) * 100;

        alerts.push({
          type: AlertType.EXPENSE_SPIKE,
          severity: increasePercent > 100 ? RiskSeverity.HIGH : RiskSeverity.MEDIUM,
          title: `Gasto Elevado en ${current.category}`,
          message: `Los gastos en ${current.category} aumentaron un ${increasePercent.toFixed(0)}% comparado con el mes anterior.`,
          metric: currentAmount,
          threshold: prevAmount * 1.5,
        });
      }
    }

    return alerts;
  }

  private async checkCashFlowRisk(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const revenue = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const expenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const revenueAmount = revenue._sum.totalPrice?.toNumber() || 0;
    const expenseAmount = expenses._sum.amount?.toNumber() || 0;

    if (revenueAmount > 0 && (expenseAmount / revenueAmount) > 0.9) {
      alerts.push({
        type: AlertType.CASH_FLOW_RISK,
        severity: RiskSeverity.HIGH,
        title: 'Riesgo de Flujo de Caja',
        message: `Los gastos representan el ${((expenseAmount / revenueAmount) * 100).toFixed(0)}% de los ingresos. El negocio podría tener problemas de liquidez.`,
        metric: expenseAmount,
        threshold: revenueAmount * 0.9,
      });
    }

    const recurringExpenses = await this.prisma.expense.aggregate({
      where: { companyId, isRecurring: true },
      _sum: { amount: true },
    });

    const recurringAmount = recurringExpenses._sum.amount?.toNumber() || 0;

    if (revenueAmount > 0 && (recurringAmount / revenueAmount) > 0.6) {
      alerts.push({
        type: AlertType.CASH_FLOW_RISK,
        severity: RiskSeverity.MEDIUM,
        title: 'Alto Porcentaje de Gastos Recurrentes',
        message: `Los gastos recurrentes representan el ${((recurringAmount / revenueAmount) * 100).toFixed(0)}% de los ingresos mensuales.`,
        metric: recurringAmount,
        threshold: revenueAmount * 0.6,
      });
    }

    return alerts;
  }

  private async checkProfitTrend(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];

    const now = new Date();
    const months: { start: Date; end: Date; label: string }[] = [];

    for (let i = 0; i < 3; i++) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      months.push({
        start,
        end,
        label: start.toLocaleString('es-ES', { month: 'long', year: 'numeric' }),
      });
    }

    const monthlyProfits: number[] = [];

    for (const month of months) {
      const [revenue, expenses] = await Promise.all([
        this.prisma.sale.aggregate({
          where: { companyId, date: { gte: month.start, lte: month.end } },
          _sum: { totalPrice: true },
        }),
        this.prisma.expense.aggregate({
          where: { companyId, date: { gte: month.start, lte: month.end } },
          _sum: { amount: true },
        }),
      ]);

      const rev = revenue._sum.totalPrice?.toNumber() || 0;
      const exp = expenses._sum.amount?.toNumber() || 0;
      monthlyProfits.push(rev - exp);
    }

    if (monthlyProfits[0] < 0 && monthlyProfits[1] < 0 && monthlyProfits[2] < 0) {
      alerts.push({
        type: AlertType.PROFIT_NEGATIVE,
        severity: RiskSeverity.CRITICAL,
        title: 'Tendencia de Pérdidas',
        message: `El negocio ha tenido pérdidas durante los últimos 3 meses consecutivos. Se requiere acción inmediata.`,
        metric: monthlyProfits[0],
      });
    }

    return alerts;
  }

  private async saveAlerts(companyId: string, alerts: AlertResult[]): Promise<AlertResult[]> {
    const savedAlerts: AlertResult[] = [];

    const existingAlerts = await this.prisma.alert.findMany({
      where: {
        companyId,
        status: AlertStatus.ACTIVE,
      },
    });

    const existingMap = new Map<string, AlertResult>();
    for (const alert of existingAlerts) {
      const key = `${alert.type}-${alert.relatedId || ''}`;
      existingMap.set(key, alert as any);
    }

    for (const alert of alerts) {
      const key = `${alert.type}-${alert.relatedId || ''}`;
      const existing = existingMap.get(key);

      if (existing) {
        const updated = await this.prisma.alert.update({
          where: { id: existing.id },
          data: {
            severity: alert.severity,
            title: alert.title,
            message: alert.message,
            metric: alert.metric,
            threshold: alert.threshold,
            triggeredAt: new Date(),
          },
        });
        savedAlerts.push({ ...alert, id: updated.id });
      } else {
        const created = await this.prisma.alert.create({
          data: {
            companyId,
            type: alert.type as AlertType,
            severity: alert.severity,
            title: alert.title,
            message: alert.message,
            metric: alert.metric,
            threshold: alert.threshold,
            relatedId: alert.relatedId,
            relatedType: alert.relatedType,
            status: AlertStatus.ACTIVE,
          },
        });
        savedAlerts.push({ ...alert, id: created.id });
      }
    }

    return savedAlerts;
  }

  private async verifyCompanyOwnership(companyId: string, userId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company || company.userId !== userId) {
      throw new ForbiddenException('Access denied to this company');
    }
  }

  /**
   * Generar alertas en Tiempo real usando IA (Ollama/Mistral)
   * Guarda las alertas en la BD y las retorna
   */
  async generateAIAlerts(companyId: string, userId: string): Promise<{
    alerts: AlertResult[];
    source: 'ollama' | 'rules';
    generatedAt: string;
  }> {
    try {
      await this.verifyCompanyOwnership(companyId, userId);
    } catch (error) {
      this.logger.error(`Error verifying company ownership: ${error}`);
      throw error;
    }

    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    // Obtener datos del negocio
    const context = await this.getBusinessContext(companyId);

    let alerts: AlertResult[] = [];
    let source: 'ollama' | 'rules' = 'rules';

    // Verificar si Ollama está disponible
    const ollamaAvailable = await this.checkOllamaAvailability();

    if (ollamaAvailable) {
      try {
        const prompt = this.buildAlertsPrompt(context, company?.name || 'Empresa', company?.currency || 'USD');
        const aiResponse = await this.generateWithOllama(prompt);
        
        // Parsear la respuesta de la IA
        alerts = this.parseAIAlerts(aiResponse);
        source = 'ollama';
        
        this.logger.log(`Generated ${alerts.length} alerts from Ollama for company ${companyId}`);
      } catch (error) {
        this.logger.warn(`Error using Ollama for alerts, falling back to rules: ${error}`);
        alerts = [];
        source = 'rules';
      }
    }

    // Si no hay alertas de IA o falló, usar reglas
    if (alerts.length === 0) {
      this.logger.log(`Using rule-based alerts for company ${companyId}`);
      alerts = await this.generateRuleBasedAlerts(companyId);
      source = 'rules';
    }

    // Guardar alertas en la base de datos
    const savedAlerts = await this.saveAlerts(companyId, alerts);

    return {
      alerts: savedAlerts,
      source,
      generatedAt: new Date().toISOString(),
    };
  }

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
      this.logger.warn('Ollama no está disponible');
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
   * Obtener contexto del negocio para análisis de IA
   */
  private async getBusinessContext(companyId: string) {
    try {
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

      // Ventas
      const last30DaysSales = await this.prisma.sale.aggregate({
        where: { companyId, date: { gte: thirtyDaysAgo } },
        _sum: { totalPrice: true },
        _count: true,
      });

      const previous30DaysSales = await this.prisma.sale.aggregate({
        where: { companyId, date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
        _sum: { totalPrice: true },
      });

      // Gastos
      const last30DaysExpenses = await this.prisma.expense.aggregate({
        where: { companyId, date: { gte: thirtyDaysAgo } },
        _sum: { amount: true },
        _count: true,
      });

      // Productos con stock bajo
      const lowStockProducts = await this.prisma.product.findMany({
        where: { companyId, currentStock: { lte: 10 } },
        select: { name: true, currentStock: true, minStock: true },
      });

      // Productos totales
      const totalProducts = await this.prisma.product.count({ where: { companyId } });

      return {
        sales: {
          last30Days: last30DaysSales._sum.totalPrice?.toNumber() || 0,
          previous30Days: previous30DaysSales._sum.totalPrice?.toNumber() || 0,
          transactions: last30DaysSales._count,
        },
        expenses: {
          last30Days: last30DaysExpenses._sum.amount?.toNumber() || 0,
          transactions: last30DaysExpenses._count,
        },
        inventory: {
          totalProducts,
          lowStockCount: lowStockProducts.length,
          lowStockProducts: lowStockProducts.map(p => ({
            name: p.name,
            currentStock: p.currentStock,
            minStock: p.minStock,
          })),
        },
      };
    } catch (error) {
      this.logger.error(`Error getting business context: ${error}`);
      // Return default context to avoid breaking the flow
      return {
        sales: { last30Days: 0, previous30Days: 0, transactions: 0 },
        expenses: { last30Days: 0, transactions: 0 },
        inventory: { totalProducts: 0, lowStockCount: 0, lowStockProducts: [] },
      };
    }
  }

  /**
   * Construir prompt para Ollama con los datos del negocio
   */
  private buildAlertsPrompt(context: any, companyName: string, currency: string): string {
    const growth = context.sales.previous30Days > 0 
      ? ((context.sales.last30Days - context.sales.previous30Days) / context.sales.previous30Days) * 100 
      : 0;

    const expenseRatio = context.sales.last30Days > 0 
      ? (context.expenses.last30Days / context.sales.last30Days) * 100 
      : 0;

    const prompt = `
Eres un asistente de análisis de negocios especializado en detectar problemas y oportunidades en empresas.

Analiza los siguientes datos de "${companyName}" y genera alertas inteligentes:

DATOS ACTUALES:
- Ventas últimos 30 días: ${currency} ${context.sales.last30Days.toFixed(2)}
- Ventas 30 días anteriores: ${currency} ${context.sales.previous30Days.toFixed(2)}
- Crecimiento: ${growth.toFixed(1)}%
- Transacciones de ventas: ${context.sales.transactions}
- Gastos últimos 30 días: ${currency} ${context.expenses.last30Days.toFixed(2)}
- Ratio Gastos/Ventas: ${expenseRatio.toFixed(1)}%
- Total productos: ${context.inventory.totalProducts}
- Productos con stock bajo: ${context.inventory.lowStockCount}
${context.inventory.lowStockProducts.length > 0 ? `- Productos con poco stock: ${context.inventory.lowStockProducts.map(p => `${p.name} (${p.currentStock}/${p.minStock})`).join(', ')}` : ''}

INSTRUCCIONES:
1. Analiza estos datos y genera entre 0-5 alertas maximo
2. Cada alerta debe tener: tipo (CRITICAL, HIGH, MEDIUM, LOW), título y mensaje
3. Solo genera alertas si hay problemas reales o oportunidades importantes
4. El mensaje debe ser claro y accionable

Formatea la respuesta como una lista de alertas en este formato:
ALERTA|TIPO|TÍTULO|MENSAJE

Ejemplo:
ALERTA|HIGH|Caída en Ventas|Tus ventas bajaron un 25% comparado con el mes anterior
ALERTA|MEDIUM|Stock Bajo|Tienes 3 productos con inventario bajo

Responde solo con las alertas, sin texto adicional:
`;

    return prompt;
  }

  /**
   * Parsear la respuesta de la IA para obtener alertas
   */
  private parseAIAlerts(aiResponse: string): AlertResult[] {
    const alerts: AlertResult[] = [];
    const lines = aiResponse.split('\n').filter(line => line.trim().startsWith('ALERTA|'));

    for (const line of lines) {
      const parts = line.split('|');
      if (parts.length >= 4) {
        const severity = parts[1].trim().toUpperCase() as RiskSeverity;
        const title = parts[2].trim();
        const message = parts.slice(3).join('|').trim();

        // Mapear severidad
        let mappedSeverity: RiskSeverity;
        switch (severity) {
          case 'CRITICAL':
            mappedSeverity = RiskSeverity.CRITICAL;
            break;
          case 'HIGH':
            mappedSeverity = RiskSeverity.HIGH;
            break;
          case 'MEDIUM':
            mappedSeverity = RiskSeverity.MEDIUM;
            break;
          default:
            mappedSeverity = RiskSeverity.LOW;
        }

        alerts.push({
          type: 'AI_ANALYSIS',
          severity: mappedSeverity,
          title,
          message,
        });
      }
    }

    return alerts;
  }

  /**
   * Generar alertas basadas en reglas (fallback)
   */
  private async generateRuleBasedAlerts(companyId: string): Promise<AlertResult[]> {
    const alerts: AlertResult[] = [];
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

    // Verificar caída en ventas
    const last30Sales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const prev30Sales = await this.prisma.sale.aggregate({
      where: { companyId, date: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
      _sum: { totalPrice: true },
    });

    const last30 = last30Sales._sum.totalPrice?.toNumber() || 0;
    const prev30 = prev30Sales._sum.totalPrice?.toNumber() || 0;

    if (prev30 > 0 && ((prev30 - last30) / prev30) * 100 > 20) {
      const dropPercent = ((prev30 - last30) / prev30) * 100;
      alerts.push({
        type: 'AI_ANALYSIS',
        severity: dropPercent > 40 ? RiskSeverity.CRITICAL : RiskSeverity.HIGH,
        title: 'Caída en Ventas Detectada',
        message: `Las ventas han disminuido un ${dropPercent.toFixed(1)}% comparado con el período anterior.`,
        metric: last30,
        threshold: prev30 * 0.8,
      });
    }

    // Verificar stock bajo
    const lowStockProducts = await this.prisma.product.findMany({
      where: { companyId, currentStock: { lte: 10 } },
    });

    if (lowStockProducts.length > 0) {
      alerts.push({
        type: 'AI_ANALYSIS',
        severity: RiskSeverity.MEDIUM,
        title: 'Productos con Stock Bajo',
        message: `Tienes ${lowStockProducts.length} productos con inventario bajo.`,
        metric: lowStockProducts.length,
      });
    }

    // Verificar gastos excesivos
    const last30Expenses = await this.prisma.expense.aggregate({
      where: { companyId, date: { gte: thirtyDaysAgo } },
      _sum: { amount: true },
    });

    const expenses = last30Expenses._sum.amount?.toNumber() || 0;

    if (last30 > 0 && (expenses / last30) > 0.8) {
      alerts.push({
        type: 'AI_ANALYSIS',
        severity: RiskSeverity.HIGH,
        title: 'Gastos Elevados',
        message: `Los gastos representan el ${((expenses / last30) * 100).toFixed(0)}% de los ingresos.`,
        metric: expenses,
        threshold: last30 * 0.8,
      });
    }

    return alerts;
  }
}
