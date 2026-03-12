
import { Controller, Get, Post, Param, UseGuards, Request, Query, Delete } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Get('sales')
  @ApiOperation({ summary: 'Get sales analytics' })
  getSalesAnalytics(@Param('companyId') companyId: string, @Request() req) {
    return this.analyticsService.getSalesAnalytics(companyId, req.user.id);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'Get expense analytics' })
  getExpenseAnalytics(@Param('companyId') companyId: string, @Request() req) {
    return this.analyticsService.getExpenseAnalytics(companyId, req.user.id);
  }

  @Get('insights')
  @ApiOperation({ summary: 'Get AI insights' })
  @ApiQuery({ name: 'unreadOnly', required: false })
  getInsights(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.analyticsService.getInsights(companyId, req.user.id, unreadOnly === 'true');
  }

  @Post('insights/generate')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Generate AI insights' })
  generateInsights(@Param('companyId') companyId: string, @Request() req) {
    return this.analyticsService.generateInsights(companyId, req.user.id);
  }

  @Post('insights/:insightId/read')
  @ApiOperation({ summary: 'Mark insight as read' })
  markAsRead(
    @Param('companyId') companyId: string,
    @Param('insightId') insightId: string,
    @Request() req,
  ) {
    return this.analyticsService.markInsightAsRead(insightId, companyId, req.user.id);
  }

  @Delete('insights/:insightId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete a specific insight' })
  deleteInsight(
    @Param('companyId') companyId: string,
    @Param('insightId') insightId: string,
    @Request() req,
  ) {
    return this.analyticsService.deleteInsight(insightId, companyId, req.user.id);
  }

  @Delete('insights')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete all insights for a company' })
  deleteAllInsights(@Param('companyId') companyId: string, @Request() req) {
    return this.analyticsService.deleteAllInsights(companyId, req.user.id);
  }
}

