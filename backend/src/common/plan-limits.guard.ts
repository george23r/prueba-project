import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { UsageService } from './usage.service';

export enum PlanLimitType {
  COMPANY = 'company',
  SALE = 'sale',
  PRODUCT = 'product',
}

@Injectable()
export class PlanLimitsGuard implements CanActivate {
  constructor(private usageService: UsageService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.sub;

    if (!userId) {
      return true; // Let auth guard handle this
    }

    const usageStatus = await this.usageService.getUsageStatus(userId);

    // Check based on the endpoint being accessed
    const path = request.path;

    if (path.includes('/companies') && request.method === 'POST') {
      if (!usageStatus.companies.available) {
        throw new ForbiddenException({
          message: 'Límite de empresas alcanzado',
          details: `Has alcanzado el límite de ${usageStatus.companies.limit} empresas para tu plan ${usageStatus.plan}.`,
          upgradeUrl: '/pricing',
          currentUsage: usageStatus.companies.used,
          limit: usageStatus.companies.limit,
        });
      }
    }

    if (path.includes('/sales') && request.method === 'POST') {
      if (!usageStatus.salesThisMonth.available) {
        throw new ForbiddenException({
          message: 'Límite de ventas mensuales alcanzado',
          details: `Has alcanzado el límite de ${usageStatus.salesThisMonth.limit} ventas/mes para tu plan ${usageStatus.plan}.`,
          upgradeUrl: '/pricing',
          currentUsage: usageStatus.salesThisMonth.used,
          limit: usageStatus.salesThisMonth.limit,
        });
      }
    }

    if (path.includes('/products') && request.method === 'POST') {
      if (!usageStatus.products.available) {
        throw new ForbiddenException({
          message: 'Límite de productos alcanzado',
          details: `Has alcanzado el límite de ${usageStatus.products.limit} productos para tu plan ${usageStatus.plan}.`,
          upgradeUrl: '/pricing',
          currentUsage: usageStatus.products.used,
          limit: usageStatus.products.limit,
        });
      }
    }

    return true;
  }
}
