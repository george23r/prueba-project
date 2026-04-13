import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PLAN_LIMITS, PlanLimits } from './plan-limits';

export interface UsageStatus {
  companies: { used: number; limit: number; available: boolean };
  salesThisMonth: { used: number; limit: number; available: boolean };
  products: { used: number; limit: number; available: boolean };
  plan: string;
}

@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Get current usage status for a user
   */
  async getUsageStatus(userId: string): Promise<UsageStatus> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: { plan: true },
    });

    const plan = subscription?.plan || 'FREE';
    const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;

    // Get company count
    const companyCount = await this.prisma.company.count({
      where: { userId },
    });

    // Get sales this month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const salesThisMonth = await this.prisma.sale.count({
      where: {
        company: { userId },
        date: { gte: startOfMonth },
      },
    });

    // Get total products across all companies
    const productCount = await this.prisma.product.count({
      where: {
        company: { userId },
      },
    });

    return {
      companies: {
        used: companyCount,
        limit: limits.companies,
        available: companyCount < limits.companies,
      },
      salesThisMonth: {
        used: salesThisMonth,
        limit: limits.salesPerMonth,
        available: salesThisMonth < limits.salesPerMonth,
      },
      products: {
        used: productCount,
        limit: limits.products,
        available: productCount < limits.products,
      },
      plan,
    };
  }

  /**
   * Check if user can create a new company
   */
  async canCreateCompany(userId: string): Promise<boolean> {
    const status = await this.getUsageStatus(userId);
    return status.companies.available;
  }

  /**
   * Check if user can create a new sale
   */
  async canCreateSale(userId: string): Promise<boolean> {
    const status = await this.getUsageStatus(userId);
    return status.salesThisMonth.available;
  }

  /**
   * Check if user can create a new product
   */
  async canCreateProduct(userId: string): Promise<boolean> {
    const status = await this.getUsageStatus(userId);
    return status.products.available;
  }

  /**
   * Get plan limits for a user
   */
  getPlanLimits(userId: string, plan: string): PlanLimits {
    return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
  }

  /**
   * Log usage event for analytics
   */
  async logUsageEvent(userId: string, eventType: string, metadata?: Record<string, any>): Promise<void> {
    this.logger.log(`Usage event: ${eventType} for user ${userId}`, metadata);
    // In production, you might want to store this in a separate usage events table
    // or send to an analytics service
  }
}
