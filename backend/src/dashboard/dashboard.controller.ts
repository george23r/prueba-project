
import { Controller, Get, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/dashboard')
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get dashboard summary' })
  getSummary(@Param('companyId') companyId: string, @Request() req) {
    return this.dashboardService.getSummary(companyId, req.user.id);
  }

  @Get('charts')
  @ApiOperation({ summary: 'Get chart data' })
  @ApiQuery({ name: 'period', enum: ['week', 'month', 'quarter', 'year'] })
  getCharts(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query('period') period: string,
  ) {
    return this.dashboardService.getCharts(companyId, req.user.id, period);
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Get active alerts' })
  getAlerts(@Param('companyId') companyId: string, @Request() req) {
    return this.dashboardService.getAlerts(companyId, req.user.id);
  }
}

