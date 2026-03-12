# TODO - Fix AI Insights Issues

## Plan de corrección

### 1. Backend - analytics.service.ts
- [x] Modificar `generateInsights` para limpiar insights existentes antes de crear nuevos
- [x] Agregar método `deleteInsight` para eliminar un insight específico
- [x] Agregar método `deleteAllInsights` para eliminar todos los insights de una empresa

### 2. Backend - analytics.controller.ts
- [x] Agregar endpoint DELETE para eliminar un insight específico
- [x] Agregar endpoint DELETE para eliminar todos los insights

### 3. Frontend - api.ts
- [x] Agregar método `deleteInsight`
- [x] Agregar método `deleteAllInsights`

### 4. Frontend - analytics/page.tsx
- [x] Agregar botón para eliminar insights individuales
- [x] Agregar botón para eliminar todos los insights
- [x] Corregir actualización de estado sin necesidad de recargar

---

## Progreso

### Completado:
- Análisis del problema
- Implementación de cambios en backend
- Implementación de cambios en frontend

