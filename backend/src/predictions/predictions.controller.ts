
import { Controller, Get, Post, Param, UseGuards, Request, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PredictionsService } from './predictions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, PredictionPeriod } from '@prisma/client';

@ApiTags('Predictions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/predictions')
export class PredictionsController {
  constructor(private predictionsService: PredictionsService) {}

  @Get('sales')
  @ApiOperation({ summary: 'Get sales predictions' })
  @ApiQuery({ name: 'period', enum: ['WEEK', 'MONTH', 'QUARTER'] })
  getSalesPredictions(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query('period') period?: PredictionPeriod,
  ) {
    return this.predictionsService.getSalesPredictions(companyId, req.user.id, period || 'MONTH');
  }

  @Get('demand')
  @ApiOperation({ summary: 'Get demand predictions' })
  @ApiQuery({ name: 'productId', required: false })
  getDemandPredictions(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query('productId') productId?: string,
  ) {
    return this.predictionsService.getDemandPredictions(companyId, req.user.id, productId);
  }

  @Post('generate')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Generate new predictions' })
  @ApiQuery({ name: 'period', enum: ['WEEK', 'MONTH', 'QUARTER'] })
  generatePredictions(
    @Param('companyId') companyId: string,
    @Request() req,
    @Query('period') period?: PredictionPeriod,
  ) {
    return this.predictionsService.generatePredictions(companyId, req.user.id, period || 'MONTH');
  }
}

