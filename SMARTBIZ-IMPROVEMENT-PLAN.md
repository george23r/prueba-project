# SmartBiz - Plan de Mejoras y Nuevas Funcionalidades

## 1. Información Recopilada

### Arquitectura Actual
- **Backend**: NestJS con arquitectura modular
- **Base de datos**: PostgreSQL con Prisma ORM
- **Frontend**: Next.js 14 + TailwindCSS + Recharts
- **IA Local**: Ollama + Mistral

### Módulos Existentes
- `auth` - Autenticación JWT
- `users` - Gestión de usuarios
- `companies` - CRUD de empresas
- `sales` - Ventas con items
- `products` - Productos con inventario
- `expenses` - Gastos categorizados
- `dashboard` - Métricas del negocio
- `analytics` - Análisis de datos
- `predictions` - Predicciones de ventas
- `recommendations` - Recomendaciones
- `risks` - Evaluación de riesgos
- `ai-agent` - Chatbot con Ollama

### Schema Existente
- **User**: tiene campo `role` (USER/ADMIN)
- **Company**: tiene `businessHealthScore`
- **Insight**: ya tiene tipos y categorías
- **RiskAssessment**: tiene severidades y tipos

---

## 2. Plan de Implementación

### FASE 1: Sistema de Alertas Inteligentes (Smart Alert System)

#### Objetivos
- Crear detección automática de riesgos del negocio
- Notificaciones proactivas
- Almacenamiento de alertas en BD
- API expuesta parafrontend

#### Archivos a crear/modificar
```
backend/
├── src/
│   ├── alerts/                    [NUEVO MÓDULO]
│   │   ├── alerts.module.ts
│   │   ├── alerts.controller.ts
│   │   ├── alerts.service.ts
│   │   ├── alerts.gateway.ts     [WebSocket para notificaciones]
│   │   └── dto/
│   │       ├── create-alert.dto.ts
│   │       └── update-alert.dto.ts
```

#### Algoritmo de Detección
```typescript
// Tipos de alertas
enum AlertType {
  LOW_INVENTORY = 'LOW_INVENTORY',
  SALES_DROP = 'SALES_DROP',
  EXPENSE_SPIKE = 'EXPENSE_SPIKE',
  PROFIT_NEGATIVE = 'PROFIT_NEGATIVE',
  CASH_FLOW_RISK = 'CASH_FLOW_RISK',
  SEASONAL_CHANGE = 'SEASONAL_CHANGE'
}

enum AlertSeverity {
  INFO = 'INFO',
  WARNING = 'WARNING',
  CRITICAL = 'CRITICAL'
}

// Lógica de detección
class AlertDetector {
  // 1. Low Inventory Alert
  // Si currentStock <= minStock → Alerta inmediata
  
  // 2. Sales Drop Alert
  // Si ventasúltimo mes < ventas mes anterior * 0.8 → Alerta
  
  // 3. Expense Spike
  // Si gasto categoría > promedio * 1.5 → Alerta
  
  // 4. Profit Trend
  // Si (ingresos - gastos) < 0 por 3 meses consecutivos → Alerta
}
```

#### API Propuesta
```
GET  /api/alerts/:companyId          - Obtener alertas
GET  /api/alerts/:companyId/unread   - Obtener alertas no leídas
PUT  /api/alerts/:id/read            - Marcar como leída
DELETE /api/alerts/:id               - Eliminar alerta
POST /api/alerts/trigger             - Forzar análisis manual
```

---

### FASE 2: Detección de Anomalías (Anomaly Detection)

#### Objetivos
- Detectar anomalías en gastos
- Detectar anomalías en ventas
- Usar Z-score y umbrales estadísticos

#### Archivos a crear
```
backend/
├── src/
│   └── anomaly-detection/            [NUEVO MÓDULO]
│       ├── anomaly-detection.module.ts
│       ├── anomaly-detection.service.ts
│       └── anomaly-detection.controller.ts
```

#### Algoritmo Z-Score
```typescript
interface AnomalyResult {
  metric: string;
  currentValue: number;
  expectedValue: number;
  zScore: number;
  isAnomaly: boolean;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
}

// Fórmula Z-Score
// z = (x - μ) / σ
// Donde:
//   x = valor actual
//   μ = promedio histórico
//   σ = desviación estándar
//
// |z| > 3 → Anomalía crítica
// |z| > 2 → Anomalía alta
// |z| > 1.5 → Anomalía moderada
```

#### Detección de Anomalías en Gastos
```typescript
// Comparar cada categoría de gasto con su promedio histórico
// Si gasto_actual > promedio * (1 + umbral) → Anomalía

// Ejemplo:
// Transporte promedio: $500/mes
// Transporte actual: $2000/mes
// Aumento: 300% → Z-Score > 2 → ANOMALÍA DETECTADA
```

#### Detección de Anomalías en Ventas
```typescript
// Detectar días/semanas con ventas anormales
// Comparar con mismo período del mes anterior
// Detectar patrones inusuales (ventas = 0, ventas extremely altas)
```

---

### FASE 3: Agente IA Avanzado con RAG

#### Objetivos
- Implementar Retrieval Augmented Generation
- Consultar datos relevantes de la BD
- Enviar contexto estructurado a Mistral
- Actuar como consultor de negocios

#### Mejoras al Módulo Existente
```typescript
// Actualizar ai-agent.service.ts

interface RAGContext {
  // Datos retrieval
  relevantSales: SalesData[];
  relevantExpenses: ExpenseData[];
  relevantProducts: ProductData[];
  
  // Métricas resumidas
  summaryMetrics: {
    totalRevenue: number;
    totalExpenses: number;
    profit: number;
    growth: number;
  };
  
  // Contexto temporal
  period: 'day' | 'week' | 'month' | 'quarter';
  comparison: 'previous' | 'last_year' | 'average';
}

// Flujo RAG
async function ragAnswerQuestion(question: string): Promise<string> {
  // 1. Analizar pregunta → extraer entidades y fecha
  const entities = extractEntities(question);
  
  // 2. Retrieval → buscar datos relevantes
  const relevantData = await retrieveRelevantData(entities);
  
  // 3. Resumir métricas
  const summary = summarizeData(relevantData);
  
  // 4. Construir prompt con contexto
  const prompt = buildRAGPrompt(question, summary);
  
  // 5. Enviar a Mistral
  const answer = await generateWithOllama(prompt);
  
  return answer;
}
```

#### Estrategias de Prompt
```typescript
const SYSTEM_PROMPT = `
Eres un Consultor de Negocios Senior con 20 años de experiencia.
Tu rol es analizar datos empresariales y proporcionar insights accionables.

INSTRUCCIONES:
1. Analiza los datos proporcionados
2. Identifica tendencias y patrones
3. Proporciona recomendaciones específicas
4. Usa un tono profesional pero accesible
5. Incluye métricas cuando sea relevante

FORMATO DE RESPUESTA:
- Sección: "Análisis" - Tu evaluación de los datos
- Sección: "Hallazgos" - Puntos clave identificados
- Sección: "Recomendaciones" - Acciones sugeridas
- Sección: "Próximos Pasos" - Sugerencias para el futuro
`;
```

---

### FASE 4: Reportes Automatizados de Negocios

#### Objetivos
- Generar reportes semanales, mensuales, de salud
- Incluir métricas, gráficos, insights IA
- API para generar y obtener reportes

#### Archivos a crear
```
backend/
├── src/
│   └── reports/                    [NUEVO MÓDULO]
│       ├── reports.module.ts
│       ├── reports.controller.ts
│       ├── reports.service.ts
│       └── templates/
│           ├── executive.template.ts
│           ├── weekly.template.ts
│           ├── monthly.template.ts
│           └── health.template.ts
```

#### Tipos de Reporte
```typescript
enum ReportType {
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  EXECUTIVE = 'EXECUTIVE',
  HEALTH = 'HEALTH'
}

interface BusinessReport {
  id: string;
  companyId: string;
  type: ReportType;
  period: {
    startDate: Date;
    endDate: Date;
  };
  
  // Secciones del reporte
  sections: {
    summary: SectionSummary;
    sales: SalesSection;
    expenses: ExpenseSection;
    inventory: InventorySection;
    risks: RiskSection;
    aiInsights: AIInsightSection;
    predictions: PredictionSection;
  };
  
  generatedAt: Date;
  pdfUrl?: string;
  jsonUrl?: string;
}
```

#### Estructura de Reporte Semanal
```typescript
const weeklyReportTemplate = {
  title: 'Reporte Semanal de Negocios',
  sections: [
    {
      name: 'Resumen Ejecutivo',
      metrics: ['ingresos_total', 'gastos_total', 'utilidad', 'crecimiento']
    },
    {
      name: 'Análisis de Ventas',
      metrics: ['ventas_dia', 'ticket_promedio', 'productos_top']
    },
    {
      name: 'Análisis de Gastos',
      metrics: ['gastos_por_categoria', 'variacion_vs_semana_pasada']
    },
    {
      name: 'Inventario',
      metrics: ['stock_bajo', 'productos_reorden', 'rotacion']
    },
    {
      name: 'Riesgos y Alertas',
      metrics: ['alertas_activas', 'health_score', 'riesgos_criticos']
    },
    {
      name: 'Insights IA',
      content: 'Análisis automático de tendencias y recomendaciones'
    }
  ]
};
```

---

### FASE 5: Optimización de Inventario

#### Objetivos
- Mejorar recomendaciones usando historial de ventas
- Calcular demanda predicha
- Generar órdenes de compra sugeridas

#### Mejoras al Recommendations Service
```typescript
interface InventoryOptimization {
  productId: string;
  productName: string;
  
  // Análisis actual
  currentStock: number;
  minStock: number;
  maxStock: number;
  
  // Análisis de demanda
  avgDailySales: number;
  salesTrend: 'increasing' | 'stable' | 'decreasing';
  predictedDemand30Days: number;
  
  // Optimización
  reorderPoint: number;        // Cuándo reordenar
  reorderQuantity: number;     // Cuánto ordenar
  optimalStock: number;        // Stock óptimo
  daysUntilStockout: number;   // Días hasta quedarse sin stock
  
  // Recomendación
  urgency: 'critical' | 'high' | 'medium' | 'low';
  recommendation: string;
  estimatedCost: number;
}

// Algoritmo de optimización
function calculateOptimalOrder(
  currentStock: number,
  avgDailySales: number,
  leadTimeDays: number,
  serviceLevel: number = 0.95
) {
  // Demand forecasting con tendencia
  const predictedDemand = forecastDemand(avgDailySales, salesTrend);
  
  // Safety stock (inventario de seguridad)
  const demandVariability = calculateStdDev();
  const safetyStock = serviceLevel * demandVariability * Math.sqrt(leadTimeDays);
  
  // Reorder point
  const reorderPoint = (avgDailySales * leadTimeDays) + safetyStock;
  
  // Economic Order Quantity (EOQ)
  const eoq = Math.sqrt((2 * annualDemand * orderingCost) / holdingCost);
  
  return { reorderPoint, reorderQuantity: eoq, safetyStock };
}
```

---

### FASE 6: Control de Acceso Basado en Roles (RBAC)

#### Objetivos
- Implementar RBAC completo
- Roles: Admin, Manager, Employee
- Guards en NestJS
- Protección de rutas en frontend

#### Actualización del Schema
```prisma
// schema.prisma - actualizar enum Role
enum Role {
  USER      //= Empleado - solo ventas
  MANAGER   //= Manager - ventas, productos, analytics
  ADMIN     //= Admin - acceso total
}
```

#### Guards de NestJS
```typescript
// src/auth/guards/roles.guard.ts
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);
    
    if (!requiredRoles) {
      return true;
    }
    
    const { user } = context.switchToHttp().getRequest();
    return requiredRoles.some((role) => user.role === role);
  }
}

// Decorador
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
```

#### Uso en Controladores
```typescript
@Controller('companies')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CompaniesController {
  
  // Solo Admin
  @Post()
  @Roles(Role.ADMIN)
  create(@Body() createCompanyDto: CreateCompanyDto) {}
  
  // Admin y Manager
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER)
  findAll() {}
  
  // Todos
  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.USER)
  findOne(@Param('id') id: string) {}
}
```

#### Permisos por Rol
```typescript
const ROLE_PERMISSIONS = {
  [Role.ADMIN]: [
    'companies:create', 'companies:read', 'companies:update', 'companies:delete',
    'users:create', 'users:read', 'users:update', 'users:delete',
    'sales:create', 'sales:read', 'sales:update', 'sales:delete',
    'products:create', 'products:read', 'products:update', 'products:delete',
    'expenses:create', 'expenses:read', 'expenses:update', 'expenses:delete',
    'analytics:read', 'predictions:read', 'reports:create', 'reports:read',
    'risks:read', 'recommendations:read', 'alerts:read'
  ],
  [Role.MANAGER]: [
    'companies:read',
    'sales:create', 'sales:read', 'sales:update',
    'products:create', 'products:read', 'products:update',
    'expenses:create', 'expenses:read', 'expenses:update',
    'analytics:read', 'predictions:read',
    'risks:read', 'recommendations:read', 'alerts:read'
  ],
  [Role.USER]: [
    'sales:create', 'sales:read',
    'products:read',
    'expenses:create', 'expenses:read',
    'dashboard:read'
  ]
};
```

---

### FASE 7: Mejoras al Dashboard Inteligente

#### Widgets a Agregar
```typescript
interface DashboardWidget {
  id: string;
  type: WidgetType;
  title: string;
  size: 'small' | 'medium' | 'large';
  position: { x: number; y: number };
  config: WidgetConfig;
}

enum WidgetType {
  RISK_ALERTS = 'RISK_ALERTS',
  SALES_TREND = 'SALES_TREND',
  PROFIT_ESTIMATION = 'PROFIT_ESTIMATION',
  TOP_PRODUCTS = 'TOP_PRODUCTS',
  HEALTH_SCORE = 'HEALTH_SCORE',
  AI_INSIGHTS = 'AI_INSIGHTS',
  PREDICTIONS = 'PREDICTIONS',
  ANOMALIES = 'ANOMALIES',
  INVENTORY_ALERTS = 'INVENTORY_ALERTS'
}

// Widget: Risk Alerts
const riskAlertsWidget = {
  type: 'RISK_ALERTS',
  data: {
    alerts: [
      { severity: 'CRITICAL', message: 'Stock bajo en 5 productos', action: 'view_inventory' },
      { severity: 'HIGH', message: 'Gastos operativos elevados', action: 'view_expenses' }
    ]
  }
};

// Widget: Profit Estimation
const profitEstimationWidget = {
  type: 'PROFIT_ESTIMATION',
  data: {
    estimatedProfit: 15000,
    profitMargin: 0.25,
    trend: 'up',
    breakdown: { revenue: 60000, expenses: 45000 }
  }
};
```

---

### FASE 8: Documentación de Arquitectura

#### Documentos a Generar
```
docs/
├── ARCHITECTURE.md           - Arquitectura general del sistema
├── MODULES.md               - Explicación de cada módulo
├── AI_COMPONENTS.md         - Componentes de IA
├── DATA_FLOW.md             - Flujo de datos
├── PREDICTION_METHODOLOGY.md - Metodología de predicciones
├── RISK_SCORING.md          - Metodología de scoring de riesgos
├── API_REFERENCE.md         - Referencia de API
└── DEPLOYMENT.md            - Guía de despliegue
```

#### Contenido de ARCHITECTURE.md
```markdown
# SmartBiz - Arquitectura del Sistema

## Visión General
SmartBiz es una plataforma SaaS de Business Intelligence con IA para PYMES.

## Stack Tecnológico
- Frontend: Next.js 14, TailwindCSS, Recharts
- Backend: NestJS, PostgreSQL, Prisma
- IA: Ollama + Mistral (local)

## Arquitectura de Capas
┌─────────────────────────────────────────┐
│           Frontend (Next.js)            │
│  - Pages, Components, Hooks, Store     │
└────────────────┬────────────────────────┘
                 │ REST API
┌────────────────▼────────────────────────┐
│         Backend (NestJS)                 │
│  - Controllers → Services → Repository  │
└────────────────┬────────────────────────┘
                 │
┌────────────────▼────────────────────────┐
│       Capa de Datos (Prisma)             │
│  - PostgreSQL Database                   │
└─────────────────────────────────────────┘
```

---

## 3. Archivos Dependientes a Modificar

### Backend
| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `app.module.ts` | Modificar | Importar nuevos módulos |
| `prisma/schema.prisma` | Modificar | Agregar modelo Alerts, actualizar Roles |
| `auth/guards/roles.guard.ts` | Crear | Guard para RBAC |
| `ai-agent/ai-agent.service.ts` | Modificar | Agregar RAG |
| `recommendations/service.ts` | Modificar | Mejorar optimización |

### Frontend
| Archivo | Acción | Descripción |
|---------|--------|-------------|
| `lib/api.ts` | Modificar | Agregar endpoints |
| `app/dashboard/page.tsx` | Modificar | Agregar widgets |
| `app/alerts/page.tsx` | Crear | Página de alertas |

---

## 4. Pasos de Implementación

### Paso 1: Preparación
- [ ] Revisar configuración actual
- [ ] Instalar dependencias necesarias
- [ ] Configurar base de datos

### Paso 2: RBAC
- [ ] Actualizar schema de Prisma
- [ ] Crear RolesGuard
- [ ] Proteger rutas existentes
- [ ] Actualizar frontend

### Paso 3: Sistema de Alertas
- [ ] Crear modelo Alert
- [ ] Implementar servicio de alertas
- [ ] Crear controlador
- [ ] Integrar con frontend

### Fase 4: Detección de Anomalías
- [ ] Crear servicio de detección
- [ ] Implementar algoritmos Z-Score
- [ ] Agregar endpoint
- [ ] Mostrar en analytics

### Fase 5: AI Agent con RAG
- [ ] Mejorar retrieve de datos
- [ ] Optimizar prompts
- [ ] Agregar más contexto

### Fase 6: Reportes
- [ ] Crear módulo de reportes
- [ ] Implementar templates
- [ ] API de generación

### Fase 7: Dashboard
- [ ] Agregar nuevos widgets
- [ ] Mejoras visuales

### Fase 8: Documentación
- [ ] Generar documentación

---

## 5. Notas Importantes

1. **Todo funciona con IA local (Ollama + Mistral)** - No requiere servicios cloud
2. **Arquitectura modular** - Mantener el patrón existente
3. **Escalabilidad** - Diseñar para crecimiento
4. **Retrocompatibilidad** - No romper funcionalidades existentes
5. **Testing** - Agregar tests unitarios

---

## 6. Comandos de Desarrollo

```bash
# Backend
cd backend
npm run start:dev

# Frontend  
cd frontend
npm run dev

# Prisma
npx prisma migrate dev
npx prisma generate
```

