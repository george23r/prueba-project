import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  // Generate a unique SKU based on company and product name
  private generateSku(companyId: string, name: string, existingCount: number): string {
    const prefix = name
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .substring(0, 3)
      .padStart(3, 'X');
    
    const timestamp = Date.now().toString().slice(-4);
    const count = (existingCount + 1).toString().padStart(4, '0');
    
    return `${prefix}-${count}-${timestamp}`;
  }

  // Generate a simple barcode (EAN-13 compatible format)
  private generateBarcode(companyId: string, productId: string): string {
    // Create a barcode-like number using company prefix + product id hash
    const companyPrefix = companyId.substring(0, 3).toUpperCase().replace(/[^0-9]/g, '0');
    const productHash = Math.abs(productId.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0)).toString().padStart(9, '0');
    
    // Take first 12 digits and calculate check digit
    const baseNumber = companyPrefix + productHash.substring(0, 9);
    const checkDigit = this.calculateEan13CheckDigit(baseNumber);
    
    return baseNumber + checkDigit;
  }

  // Calculate EAN-13 check digit
  private calculateEan13CheckDigit(code: string): string {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const digit = parseInt(code[i], 10);
      sum += i % 2 === 0 ? digit : digit * 3;
    }
    const checkDigit = (10 - (sum % 10)) % 10;
    return checkDigit.toString();
  }

  async create(companyId: string, userId: string, dto: CreateProductDto) {
    await this.verifyCompanyOwnership(companyId, userId);

    // Get existing product count for SKU generation
    const productCount = await this.prisma.product.count({ where: { companyId } });

    // Generate SKU if not provided
    let sku = dto.sku;
    if (!sku) {
      sku = this.generateSku(companyId, dto.name, productCount);
    }

    // Generate barcode if not provided
    const tempId = `prod_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const barcode = this.generateBarcode(companyId, tempId);

    return this.prisma.product.create({
      data: {
        companyId,
        name: dto.name,
        sku,
        barcode,
        category: dto.category,
        costPrice: dto.costPrice,
        sellingPrice: dto.sellingPrice,
        currentStock: dto.currentStock || 0,
        minStock: dto.minStock || 10,
        maxStock: dto.maxStock || 100,
      },
    });
  }

  async findAll(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.product.findMany({
      where: { companyId },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string, companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    const product = await this.prisma.product.findFirst({
      where: { id, companyId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async update(id: string, companyId: string, userId: string, dto: UpdateProductDto) {
    await this.findById(id, companyId, userId);

    return this.prisma.product.update({
      where: { id },
      data: dto,
    });
  }

  async delete(id: string, companyId: string, userId: string) {
    await this.findById(id, companyId, userId);

    return this.prisma.product.delete({
      where: { id },
    });
  }

  async getLowStockProducts(companyId: string, userId: string) {
    await this.verifyCompanyOwnership(companyId, userId);

    return this.prisma.product.findMany({
      where: {
        companyId,
        currentStock: {
          lte: 10, // Below minimum threshold
        },
      },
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

