
import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Expenses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/expenses')
export class ExpensesController {
  constructor(private expensesService: ExpensesService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER, Role.USER)
  @ApiOperation({ summary: 'Create a new expense' })
  create(@Param('companyId') companyId: string, @Request() req, @Body() dto: CreateExpenseDto) {
    return this.expensesService.create(companyId, req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all expenses for a company' })
  findAll(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query() filters: ExpenseFiltersDto,
  ) {
    return this.expensesService.findAll(companyId, req.user.id, filters);
  }

  @Get('summary')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER, Role.USER)
  @ApiOperation({ summary: 'Get expenses summary' })
  getSummary(@Param('companyId') companyId: string, @Request() req) {
    return this.expensesService.getExpensesSummary(companyId, req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get expense by ID' })
  findOne(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.expensesService.findById(id, companyId, req.user.id);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update expense' })
  update(
    @Param('companyId') companyId: string,
    @Param('id') id: string,
    @Request() req,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(id, companyId, req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete expense' })
  remove(@Param('companyId') companyId: string, @Param('id') id: string, @Request() req) {
    return this.expensesService.delete(id, companyId, req.user.id);
  }
}

