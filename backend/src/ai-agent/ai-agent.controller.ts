import { Controller, Post, Get, Body, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { AiAgentService } from './ai-agent.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface AnalyzeDto {
  companyId: string;
}

interface ChatDto {
  companyId: string;
  question: string;
}

interface ReportDto {
  companyId: string;
  reportType: 'executive' | 'sales' | 'financial' | 'risk';
}

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiAgentController {
  constructor(private readonly aiAgentService: AiAgentService) {}

  /**
   * Análisis completo de datos de la empresa
   * POST /ai/analyze
   */
  @Post('analyze')
  @HttpCode(HttpStatus.OK)
  async analyzeData(@Request() req: any, @Body() dto: AnalyzeDto) {
    return this.aiAgentService.analyzeData(dto.companyId, req.user.id);
  }

  /**
   * Generar insights inteligentes usando IA
   * POST /ai/insights
   */
  @Post('insights')
  @HttpCode(HttpStatus.OK)
  async generateSmartInsights(@Request() req: any, @Body() dto: AnalyzeDto) {
    return this.aiAgentService.generateSmartInsights(dto.companyId, req.user.id);
  }

  /**
   * Chat con IA sobre los datos del negocio
   * POST /ai/chat
   */
  @Post('chat')
  @HttpCode(HttpStatus.OK)
  async chat(@Request() req: any, @Body() dto: ChatDto) {
    return this.aiAgentService.answerQuestion(dto.companyId, req.user.id, dto.question);
  }

  /**
   * Generar reportes estructurados
   * POST /ai/report
   */
  @Post('report')
  @HttpCode(HttpStatus.OK)
  async generateReport(@Request() req: any, @Body() dto: ReportDto) {
    return this.aiAgentService.generateReport(dto.companyId, req.user.id, dto.reportType);
  }

  /**
   * Obtener sugerencias de preguntas
   * GET /ai/suggestions
   */
  @Get('suggestions')
  @HttpCode(HttpStatus.OK)
  getSuggestions() {
    return {
      suggestions: [
        {
          category: 'Ventas',
          questions: [
            '¿Cuánto he vendido en total?',
            '¿Cuál es mi crecimiento de ventas?',
            '¿Cuáles son mis productos más vendidos?',
          ],
        },
        {
          category: 'Gastos',
          questions: [
            '¿Cuánto he gastado este mes?',
            '¿Cuáles son mis gastos más altos?',
            '¿Cuál es mi ratio de gastos?',
          ],
        },
        {
          category: 'Inventario',
          questions: [
            '¿Qué productos tienen stock bajo?',
            '¿Cuántos productos tengo en inventario?',
            '¿Necesito reordenar inventario?',
          ],
        },
        {
          category: 'Predicciones',
          questions: [
            '¿Cómo будут mis ventas en el futuro?',
            '¿Se espera crecimiento o caída?',
            '¿Cuál es la predicción para los próximos 30 días?',
          ],
        },
        {
          category: 'Riesgos',
          questions: [
            '¿Cuál es mi Business Health Score?',
            '¿Qué riesgos tiene mi negocio?',
            '¿Cómo está la salud de mi empresa?',
          ],
        },
        {
          category: 'Recomendaciones',
          questions: [
            '¿Qué me recomiendas hacer?',
            '¿Cómo puedo mejorar mi negocio?',
            '¿Qué acciones debo tomar?',
          ],
        },
      ],
    };
  }
}

