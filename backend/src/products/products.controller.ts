
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto, UpdateProductDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Create a new product' })
  create(@Param('companyId') companyId: string, @Request() req, @Body() dto: CreateProductDto) {
    return this.productsService.create(companyId, req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all products for a company' })
  findAll(@Param('companyId') companyId: string, @Request() req) {
    return this.productsService.findAll(companyId, req.user.id);
  }

  @Get('low-stock')
  @ApiOperation({ summary: 'Get low stock products' })
  getLowStock(@Param('companyId') companyId: string, @Request() req) {
    return this.productsService.getLowStockProducts(companyId, req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  findOne(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.productsService.findById(id, companyId, req.user.id);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update product' })
  update(
    @Param('companyId') companyId: string,
    @Param('id') id: string,
    @Request() req,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productsService.update(id, companyId, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete product' })
  remove(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.productsService.delete(id, companyId, req.user.id);
  }
}

