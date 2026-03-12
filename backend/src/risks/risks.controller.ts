
import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RisksService } from './risks.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Risks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('companies/:companyId/risks')
export class RisksController {
  constructor(private risksService: RisksService) {}

  @Get()
  @ApiOperation({ summary: 'Get risk assessments' })
  getRiskAssessments(@Param('companyId') companyId: string, @Request() req) {
    return this.risksService.getRiskAssessments(companyId, req.user.id);
  }

  @Get('health-score')
  @ApiOperation({ summary: 'Get business health score' })
  getHealthScore(@Param('companyId') companyId: string, @Request() req) {
    return this.risksService.getHealthScore(companyId, req.user.id);
  }
}

