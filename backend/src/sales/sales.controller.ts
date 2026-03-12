
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SalesService } from './sales.service';
import { CreateSaleDto, UpdateSaleDto, SaleFiltersDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Sales')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/sales')
export class SalesController {
  constructor(private salesService: SalesService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER, Role.USER)
  @ApiOperation({ summary: 'Create a new sale' })
  create(@Param('companyId') companyId: string, @Request() req, @Body() dto: CreateSaleDto) {
    return this.salesService.create(companyId, req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all sales for a company' })
  findAll(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query() filters: SaleFiltersDto,
  ) {
    return this.salesService.findAll(companyId, req.user.id, filters);
  }

  @Get('summary')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER, Role.USER)
  @ApiOperation({ summary: 'Get sales summary' })
  getSummary(@Param('companyId') companyId: string, @Request() req) {
    return this.salesService.getSalesSummary(companyId, req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get sale by ID' })
  findOne(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.salesService.findById(id, companyId, req.user.id);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update sale' })
  update(
    @Param('companyId') companyId: string,
    @Param('id') id: string,
    @Request() req,
    @Body() dto: UpdateSaleDto,
  ) {
    return this.salesService.update(id, companyId, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete sale' })
  remove(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.salesService.delete(id, companyId, req.user.id);
  }
}

