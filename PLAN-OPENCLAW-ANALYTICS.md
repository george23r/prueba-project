# Plan de Integración OpenClaw - Módulo Analytics

## Información Recopilada

### Estado Actual del Proyecto
- **Tech Stack**: NestJS (Backend) + Next.js 14 (Frontend) + PostgreSQL + Prisma
- **Módulos de IA existentes**:
  - `AnalyticsService`: Insights básicos con reglas simples (declive de ventas, stock bajo, ratio de gastos)
  - `PredictionsService`: Predicciones usando promedio móvil simple
  - `RecommendationsService`: Recomendaciones de inventario y gastos
  - `RisksService`: Evaluación de riesgos y health score

### Limitaciones Actuales
1. **Insights limitados**: Solo detectan cambios >20% en ventas, productos con stock<10, ratio gastos>70%
2. **Predicciones simples**: Usan promedio móvil sin análisis de series temporales avanzado
3. **Sin capacidad conversacional**: El usuario no puede interactuar preguntando sobre sus datos
4. **Insights genéricos**: No consideran contexto específico del negocio

---

## Plan de Implementación

### Objetivo
Transformar el módulo de Analytics en un asistente de IA conversacional que permita:
- Generación de insights más profundos y contextualizados
- Predicciones más precisas usando análisis de patrones
- Chat interactivo para preguntar sobre los datos del negocio

---

## Arquitectura Propuesta

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ Analytics   │  │ AI Chat     │  │ Dashboard Mejorado      │ │
│  │ Page        │  │ Panel       │  │ con Insights Visuales   │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        BACKEND                                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ Analytics   │  │ AI Agent    │  │ OpenClaw Integration   │ │
│  │ Controller  │  │ Service     │  │ (AI Processing)          │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│                              │                                    │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │                    DATA LAYER                               ││
│  │  Sales | Expenses | Products | Predictions | Insights     ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

---

## Archivos a Modificar

### 1. Backend - Nuevo Servicio de AI Agent
**Archivo**: `backend/src/ai-agent/ai-agent.service.ts` (NUEVO)
- Servicio principal que maneja las llamadas a OpenClaw
- Métodos:
  - `analyzeData(companyId)`: Análisis completo de datos
  - `generateSmartInsights(companyId)`: Insights avanzados
  - `answerQuestion(companyId, question)`: Responder preguntas
  - `generateReport(companyId, reportType)`: Generar reportes

### 2. Backend - Nuevo Controller de AI
**Archivo**: `backend/src/ai-agent/ai-agent.controller.ts` (NUEVO)
- Endpoints REST para el AI Agent
- Endpoints:
  - `POST /ai/analyze` - Análisis completo
  - `POST /ai/insights` - Generar insights inteligentes
  - `POST /ai/chat` - Chat con IA sobre datos
  - `POST /ai/report` - Generar reportes

### 3. Backend - Nuevo Módulo AI
**Archivo**: `backend/src/ai-agent/ai-agent.module.ts` (NUEVO)
- Registro del servicio y controller

### 4. Backend - Actualizar AppModule
**Archivo**: `backend/src/app.module.ts`
- Importar AI Agent Module

### 5. Frontend - Nuevo Componente de Chat AI
**Archivo**: `frontend/src/components/ai-chat-panel.tsx` (NUEVO)
- Panel lateral de chat conversacional
- Historial de conversaciones
- Sugerencias de preguntas

### 6. Frontend - Actualizar Analytics Page
**Archivo**: `frontend/src/app/analytics/page.tsx`
- Agregar pestaña de "AI Assistant"
- Integrar panel de chat
- Mostrar insights mejorados

### 7. Frontend - Actualizar API
**Archivo**: `frontend/src/lib/api.ts`
- Agregar métodos para endpoints de AI

---

## Pasos de Implementación

### Paso 1: Crear estructura del AI Agent (Backend)
- [ ] Crear directorio `backend/src/ai-agent/`
- [ ] Crear `ai-agent.service.ts`
- [ ] Crear `ai-agent.controller.ts`
- [ ] Crear `ai-agent.module.ts`
- [ ] Actualizar `app.module.ts`

### Paso 2: Implementar lógica de AI Agent
- [ ] Método `analyzeData()` - Análisis completo de todos los datos
- [ ] Método `generateSmartInsights()` - Insights contextuales
- [ ] Método `answerQuestion()` - Procesamiento de preguntas
- [ ] Método `generateReport()` - Generación de reportes

### Paso 3: Crear componente de Chat (Frontend)
- [ ] Crear `ai-chat-panel.tsx`
- [ ] Implementar UI de chat
- [ ] Manejar historial de mensajes
- [ ] Agregar sugerencias de preguntas

### Paso 4: Actualizar Analytics Page
- [ ] Importar AI Chat Panel
- [ ] Agregar nueva pestaña "Asistente IA"
- [ ] Integrar con endpoints de AI

### Paso 5: Testing y validación
- [ ] Probar endpoints de AI
- [ ] Verificar integración con frontend
- [ ] Probar funcionalidades de chat

---

## Dependencias Requeridas

### Backend
```json
{
  "dependencies": {
    "openai": "^4.0.0"
  }
}
```

---

## Consideraciones de OpenClaw

OpenClaw permite que el modelo de lenguaje funcione como agente autónomo. En este contexto:

1. **Análisis Automático**: OpenClaw puede ejecutar análisis complejos sin intervención manual
2. **Generación de Código**: Puede generar código para nuevos módulos
3. **Automatización**: Puede automatizar tareas de desarrollo

**Nota**: La implementación usará patrones de AI Agent que pueden integrarse con OpenClaw cuando esté disponible en el entorno.

---

## Beneficios Esperados

1. **Insights más profundos**: Análisis contextual del negocio
2. **Interacción conversacional**: El usuario puede preguntar en lenguaje natural
3. **Reportes automáticos**: Generación de reportes detallados
4. **Predicciones mejoradas**: Análisis de patrones más sofisticados
5. **Escalabilidad**: Arquitectura preparada para integrar modelos más avanzados

---

## Tiempo Estimado

- **Fase 1** (Backend AI Agent): 2-3 horas
- **Fase 2** (Frontend Chat): 2-3 horas
- **Fase 3** (Integración): 1-2 horas
- **Total**: 5-8 horas

---

*Documento creado para el proyecto SmartBiz - Integración OpenClaw*

