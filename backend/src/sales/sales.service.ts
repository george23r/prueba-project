import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSaleDto, CreateSaleWithItemsDto, UpdateSaleDto, SaleFiltersDto } from './dto';
import { parseLocalDate } from '../common/date.utils';

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: string, userId: string, dto: CreateSaleDto | CreateSaleWithItemsDto) {
    // Verify company ownership
    await this.verifyCompanyOwnership(companyId, userId);

    // Check if it's a multi-item sale (new format) or single product (legacy)
    const isMultiItem = 'items' in dto && Array.isArray(dto.items) && dto.items.length > 0;

    if (isMultiItem) {
      return this.createMultiItemSale(companyId, userId, dto as CreateSaleWithItemsDto);
    } else {
      return this.createSingleItemSale(companyId, userId, dto as CreateSaleDto);
    }
  }

  // Método para crear venta con un solo producto (mantiene compatibilidad)
  private async createSingleItemSale(companyId: string, userId: string, dto: CreateSaleDto) {
    // Verify product exists
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, companyId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    // Validate quantity and unitPrice
    if (!dto.quantity || dto.quantity < 1) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    if (dto.unitPrice === undefined || dto.unitPrice < 0) {
      throw new BadRequestException('Unit price must be greater than or equal to 0');
    }

    // Type assertion after validation
    const quantity = dto.quantity as number;
    const unitPrice = dto.unitPrice as number;

    // Check stock availability
    if (product.currentStock < quantity) {
      throw new BadRequestException(`Insufficient stock. Available: ${product.currentStock}`);
    }

    const totalPrice = quantity * unitPrice;

    // Use transaction to ensure stock update and sale creation are atomic
    const result = await this.prisma.$transaction(async (tx) => {
      // Decrease product stock
      await tx.product.update({
        where: { id: dto.productId },
        data: { currentStock: { decrement: quantity } },
      });

// Create sale - guardar la fecha con hora media para evitar problemas de timezone
      const sale = await tx.sale.create({
        data: {
          companyId,
          channel: dto.channel || 'ONLINE',
          customerName: dto.customerName,
          notes: dto.notes,
          date: new Date(dto.date + 'T12:00:00'),
          totalPrice,
          items: {
            create: {
              productId: dto.productId!,
              quantity,
              unitPrice,
              totalPrice,
            },
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      return sale;
    });

    return result;
  }

  // Método para crear venta con múltiples productos
  private async createMultiItemSale(companyId: string, userId: string, dto: CreateSaleWithItemsDto) {
    // Verify all products exist and have sufficient stock
    const productIds = dto.items.map((item) => item.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, companyId },
    });

    if (products.length !== productIds.length) {
      throw new NotFoundException('One or more products not found');
    }

    // Check stock for each product
    for (const item of dto.items) {
      const product = products.find((p) => p.id === item.productId);
      if (product && product.currentStock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}. Available: ${product.currentStock}, Requested: ${item.quantity}`
        );
      }
    }

    // Calculate total price
    let totalPrice = 0;
    const saleItemsData = dto.items.map((item) => {
      const itemTotal = item.quantity * item.unitPrice;
      totalPrice += itemTotal;
      return {
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: itemTotal,
      };
    });

    // Use transaction to ensure stock updates and sale creation are atomic
    const result = await this.prisma.$transaction(async (tx) => {
      // Decrease stock for each product
      for (const item of dto.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { decrement: item.quantity } },
        });
      }

// Create sale with items - guardar la fecha con hora media para evitar problemas de timezone
      const sale = await tx.sale.create({
        data: {
          companyId,
          channel: dto.channel || 'ONLINE',
          customerName: dto.customerName,
          notes: dto.notes,
          date: new Date(dto.date + 'T12:00:00'),
          totalPrice,
          items: {
            create: saleItemsData,
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      return sale;
    });

    return result;
  }

  async findAll(companyId: string, userId: string, filters?: SaleFiltersDto) {
    await this.verifyCompanyOwnership(companyId, userId);

    const where: any = { companyId };

    if (filters?.startDate && filters?.endDate) {
      where.date = {
        gte: parseLocalDate(filters.startDate),
        lte: parseLocalDate(filters.endDate),
      };
    }

    if (filters?.channel) {
      where.channel = filters.channel;
    }

    return this.prisma.sale.findMany({
      where,
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { date: 'desc' },
      take: filters?.limit || 100,
      skip: filters?.offset || 0,
    });
  }

  async findById(id: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const sale = await this.prisma.sale.findFirst({
      where: { id, companyId },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!sale) {
      throw new NotFoundException('Sale not found');
    }

    return sale;
  }

  async update(id: string, companyId: string, userId: string, dto: UpdateSaleDto) {
    const sale = await this.findById(id, companyId, userId);

    // Note: Updating sales with items is complex - we'll keep it simple for now
    // and just update basic fields without changing items
    const data: any = {
      channel: dto.channel,
      customerName: dto.customerName,
      notes: dto.notes,
    };

if (dto.date) {
      data.date = new Date(dto.date + 'T12:00:00');
    }

    return this.prisma.sale.update({
      where: { id },
      data,
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  }

  async delete(id: string, companyId: string, userId: string) {
    const sale = await this.findById(id, companyId, userId);

    // Return stock to inventory before deleting
    await this.prisma.$transaction(async (tx) => {
      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { increment: item.quantity } },
        });
      }

      await tx.sale.delete({
        where: { id },
      });
    });

    return { success: true };
  }

  async getSalesSummary(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Current month sales
    const currentMonthSales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: startOfMonth },
      },
      _sum: { totalPrice: true },
      _count: true,
    });

    // Last month sales
    const lastMonthSales = await this.prisma.sale.aggregate({
      where: {
        companyId,
        date: { gte: startOfLastMonth, lte: endOfLastMonth },
      },
      _sum: { totalPrice: true },
      _count: true,
    });

    // Total sales
    const totalSales = await this.prisma.sale.aggregate({
      where: { companyId },
      _sum: { totalPrice: true },
      _count: true,
    });

    // Growth calculation
    const currentRevenue = currentMonthSales._sum.totalPrice?.toNumber() || 0;
    const lastRevenue = lastMonthSales._sum.totalPrice?.toNumber() || 0;
    const growth = lastRevenue > 0 
      ? ((currentRevenue - lastRevenue) / lastRevenue) * 100 
      : 0;

    return {
      totalRevenue: totalSales._sum.totalPrice?.toNumber() || 0,
      totalTransactions: totalSales._count,
      currentMonthRevenue: currentRevenue,
      lastMonthRevenue: lastRevenue,
      currentMonthTransactions: currentMonthSales._count,
      growth: Number(growth.toFixed(2)),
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

