import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RecommendationsService } from './recommendations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Recommendations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/recommendations')
export class RecommendationsController {
  constructor(private recommendationsService: RecommendationsService) {}

  @Get('inventory')
  @ApiOperation({ summary: 'Get inventory recommendations' })
  getInventoryRecommendations(@Param('companyId') companyId: string, @Request() req) {
    return this.recommendationsService.getInventoryRecommendations(companyId, req.user.id);
  }

  @Get('expenses')
  @ApiOperation({ summary: 'Get expense recommendations' })
  getExpenseRecommendations(@Param('companyId') companyId: string, @Request() req) {
    return this.recommendationsService.getExpenseRecommendations(companyId, req.user.id);
  }

  @Get('pricing')
  @ApiOperation({ summary: 'Get pricing recommendations' })
  getPricingRecommendations(@Param('companyId') companyId: string, @Request() req) {
    return this.recommendationsService.getPricingRecommendations(companyId, req.user.id);
  }
}

