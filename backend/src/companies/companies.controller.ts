
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CompaniesService } from './companies.service';
import { CreateCompanyDto, UpdateCompanyDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Companies')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies')
export class CompaniesController {
  constructor(private companiesService: CompaniesService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new company (Admin only)' })
  async create(@Request() req, @Body() dto: CreateCompanyDto) {
    const company = await this.companiesService.create(req.user.id, dto);
    return { company };
  }

  @Get()
  @ApiOperation({ summary: 'Get all companies for current user' })
  async findAll(@Request() req) {
    const companies = await this.companiesService.findAllByUser(req.user.id);
    return { companies };
  }

  // ========== ADMIN ENDPOINTS ==========
  
  @Get('admin/all')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all companies (Admin only)' })
  async findAllAdmin(@Request() req) {
    const companies = await this.companiesService.findAllForAdmin();
    return { companies };
  }

  @Get('admin/:id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get company by ID (Admin only)' })
  async findOneAdmin(@Param('id') id: string) {
    const company = await this.companiesService.findByIdAdmin(id);
    return { company };
  }

  @Put('admin/:id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update company (Admin only)' })
  async updateAdmin(@Param('id') id: string, @Body() dto: UpdateCompanyDto) {
    const company = await this.companiesService.updateByAdmin(id, dto);
    return { company };
  }

  @Get('admin/:id/stats')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get company statistics (Admin only)' })
  async getCompanyStats(@Param('id') id: string) {
    const stats = await this.companiesService.getCompanyStats(id);
    return stats;
  }

  // ========== USER ENDPOINTS ==========

  @Get(':id')
  @ApiOperation({ summary: 'Get company by ID' })
  findOne(@Param('id') id: string, @Request() req) {
    return this.companiesService.findById(id, req.user.id);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update company' })
  update(@Param('id') id: string, @Request() req, @Body() dto: UpdateCompanyDto) {
    return this.companiesService.update(id, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete company (Admin only)' })
  remove(@Param('id') id: string, @Request() req) {
    return this.companiesService.delete(id, req.user.id);
  }
}

