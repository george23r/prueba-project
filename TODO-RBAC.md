
# TODO - Implementación RBAC (Roles y Permisos)

## Plan de Implementación

### Paso 1: Backend - Actualizar Schema de Prisma ✅
- [x] Agregar rol MANAGER al enum Role
- [x] Ejecutar migración (requiere hacer manualmente)

### Paso 2: Backend - Crear RolesGuard ✅
- [x] Crear archivo `backend/src/auth/guards/roles.guard.ts`

### Paso 3: Backend - Crear Decorador @Roles ✅
- [x] Crear archivo `backend/src/auth/decorators/roles.decorator.ts`

### Paso 4: Backend - Actualizar AuthModule ✅
- [x] Exportar RolesGuard (ya disponible)

### Paso 5: Backend - Proteger Controladores ✅
- [x] companies.controller.ts - Actualizado
- [x] sales.controller.ts - Actualizado
- [x] products.controller.ts - Actualizado
- [x] expenses.controller.ts - Actualizado
- [x] users.controller.ts - Actualizado
- [x] dashboard.controller.ts - Actualizado
- [x] analytics.controller.ts - Actualizado
- [x] predictions.controller.ts - Actualizado
- [x] risks.controller.ts - Actualizado
- [x] alerts.controller.ts - Actualizado

### Paso 6: Frontend - Actualizar Store
- [ ] Agregar helpers de permisos en store.ts (opcional)

### Paso 7: Frontend - Proteger Rutas
- [ ] Agregar protección de rutas basada en roles (opcional)

---

## Cambios Realizados

### Archivos Modificados/Creados:
1. `backend/prisma/schema.prisma` - Agregado rol MANAGER
2. `backend/src/auth/decorators/roles.decorator.ts` - Nuevo archivo
3. `backend/src/auth/guards/roles.guard.ts` - Nuevo archivo
4. `backend/src/auth/auth.service.ts` - Actualizado para incluir role en JWT
5. `backend/src/companies/companies.controller.ts` - Actualizado
6. `backend/src/sales/sales.controller.ts` - Actualizado
7. `backend/src/products/products.controller.ts` - Actualizado
8. `backend/src/expenses/expenses.controller.ts` - Actualizado
9. `backend/src/dashboard/dashboard.controller.ts` - Actualizado
10. `backend/src/analytics/analytics.controller.ts` - Actualizado
11. `backend/src/predictions/predictions.controller.ts` - Actualizado
12. `backend/src/risks/risks.controller.ts` - Actualizado
13. `backend/src/alerts/alerts.controller.ts` - Actualizado
14. `backend/src/users/users.controller.ts` - Actualizado

---

## IMPORTANTE: Cómo funciona el RBAC

### Endpoints públicos (solo JwtAuthGuard):
- GET /companies - Listar empresas
- GET /companies/:id - Ver empresa
- GET /companies/:companyId/sales - Listar ventas
- GET /companies/:companyId/expenses - Listar gastos
- GET /companies/:companyId/products - Listar productos
- GET /companies/:companyId/dashboard/* - Dashboard
- GET /companies/:companyId/analytics/* - Analytics
- GET /companies/:companyId/predictions/* - Predicciones
- GET /companies/:companyId/risks/* - Riesgos
- GET /alerts/:companyId/* - Alertas

### Endpoints protegidos (JwtAuthGuard + RolesGuard):
- POST /companies - Crear empresa (ADMIN)
- PUT /companies/:id - Actualizar empresa (ADMIN, MANAGER)
- DELETE /companies/:id - Eliminar empresa (ADMIN)
- POST /companies/:companyId/sales - Crear venta (ADMIN, MANAGER, USER)
- PUT /companies/:companyId/sales/:id - Actualizar venta (ADMIN, MANAGER)
- DELETE /companies/:companyId/sales/:id - Eliminar venta (ADMIN, MANAGER)
- POST /companies/:companyId/products - Crear producto (ADMIN, MANAGER)
- PUT /companies/:companyId/products/:id - Actualizar producto (ADMIN, MANAGER)
- DELETE /companies/:companyId/products/:id - Eliminar producto (ADMIN, MANAGER)
- POST /companies/:companyId/expenses - Crear gasto (ADMIN, MANAGER, USER)
- PUT /companies/:companyId/expenses/:id - Actualizar gasto (ADMIN, MANAGER)
- DELETE /companies/:companyId/expenses/:id - Eliminar gasto (ADMIN, MANAGER)

---

## Para probar

1. **Reiniciar el backend completamente** (detener y reiniciar npm run start:dev)
2. **Recargar el frontend**
3. **Hacer login de nuevo** (para obtener un token con el role incluido)
4. **Probar los endpoints**


