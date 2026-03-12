
import { Controller, Get, Post, Put, Delete, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role, RiskSeverity, AlertStatus, AlertType } from '@prisma/client';

interface AuthRequest {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

@ApiTags('Alerts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  /**
   * Obtener todas las alertas de una empresa
   */
  @Get(':companyId')
  @ApiOperation({ summary: 'Get all alerts for a company' })
  async getAlerts(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
    @Query('status') status?: AlertStatus,
    @Query('severity') severity?: RiskSeverity,
    @Query('type') type?: AlertType,
    @Query('limit') limit?: number,
  ) {
    return this.alertsService.getAlerts(companyId, req.user.id, {
      status,
      severity,
      type,
      limit: limit ? Number(limit) : undefined,
    });
  }

  /**
   * Obtener alertas no leídas
   */
  @Get(':companyId/unread')
  @ApiOperation({ summary: 'Get unread alerts' })
  async getUnreadAlerts(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.getUnreadAlerts(companyId, req.user.id);
  }

  /**
   * Obtener resumen de alertas
   */
  @Get(':companyId/summary')
  @ApiOperation({ summary: 'Get alert summary' })
  async getAlertSummary(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.getAlertSummary(companyId, req.user.id);
  }

  /**
   * Marcar alerta como leída/acknowledged
   */
  @Put(':companyId/:alertId/acknowledge')
  @ApiOperation({ summary: 'Acknowledge alert' })
  async acknowledgeAlert(
    @Param('companyId') companyId: string,
    @Param('alertId') alertId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.acknowledgeAlert(alertId, companyId, req.user.id);
  }

  /**
   * Resolver alerta
   */
  @Put(':companyId/:alertId/resolve')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Resolve alert' })
  async resolveAlert(
    @Param('companyId') companyId: string,
    @Param('alertId') alertId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.resolveAlert(alertId, companyId, req.user.id);
  }

  /**
   * Descartar alerta
   */
  @Delete(':companyId/:alertId')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Dismiss alert' })
  async dismissAlert(
    @Param('companyId') companyId: string,
    @Param('alertId') alertId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.dismissAlert(alertId, companyId, req.user.id);
  }

  /**
   * Ejecutar análisis de alertas (para ejecución manual)
   */
  @Post(':companyId/analyze')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Analyze company alerts' })
  async analyzeCompany(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.analyzeCompany(companyId, req.user.id);
  }

  /**
   * Generar alertas en Tiempo Real con IA (Ollama/Mistral)
   */
  @Post(':companyId/analyze-ai')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Generate AI alerts' })
  async generateAIAlerts(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
  ) {
    try {
      return await this.alertsService.generateAIAlerts(companyId, req.user.id);
    } catch (error) {
      console.error('Error generating AI alerts:', error);
      throw error;
    }
  }

  /**
   * Eliminar todas las alertas de una empresa
   */
  @Delete(':companyId/all')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete all alerts (Admin only)' })
  async deleteAllAlerts(
    @Param('companyId') companyId: string,
    @Request() req: AuthRequest,
  ) {
    return this.alertsService.deleteAllAlerts(companyId, req.user.id);
  }
}

