# TODO - Admin Empresas y Clientes

## Plan de Implementación

### Backend - CompaniesService
- [x] 1. Agregar método `findAllForAdmin()` - Obtener todas las empresas
- [x] 2. Agregar método `findByIdAdmin(id)` - Obtener empresa por ID (sin restricción de usuario)
- [x] 3. Agregar método `updateByAdmin(id, dto)` - Actualizar empresa por admin
- [x] 4. Agregar método `getCompanyStats(id)` - Obtener estadísticas de la empresa

### Backend - CompaniesController
- [x] 5. Agregar endpoint `GET /companies/admin/all` (solo ADMIN)
- [x] 6. Agregar endpoint `GET /companies/admin/:id` (solo ADMIN)
- [x] 7. Agregar endpoint `PUT /companies/admin/:id` (solo ADMIN)
- [x] 8. Agregar endpoint `GET /companies/admin/:id/stats` (solo ADMIN)

### Frontend - API
- [x] 9. Agregar método `getAllCompaniesAdmin()` - Obtener todas las empresas
- [x] 10. Agregar método `getCompanyAdmin(id)` - Obtener empresa por ID
- [x] 11. Agregar método `updateCompanyAdmin(id, data)` - Actualizar empresa
- [x] 12. Agregar método `getCompanyStatsAdmin(id)` - Obtener estadísticas

### Frontend - Nueva Página
- [x] 13. Crear directorio `frontend/src/app/admin/companies/`
- [x] 14. Crear `frontend/src/app/admin/companies/page.tsx` - Vista principal
- [x] 15. Crear componente para lista de empresas
- [x] 16. Crear componente para editar empresa

### Frontend - Sidebar
- [x] 17. Actualizar `dashboard/page.tsx` para agregar menú de admin

---

## Archivos Modificados

1. `backend/src/companies/companies.service.ts` - Nuevos métodos admin
2. `backend/src/companies/companies.controller.ts` - Nuevos endpoints admin
3. `frontend/src/lib/api.ts` - Métodos API para admin
4. `frontend/src/app/admin/companies/page.tsx` - Nueva página
5. `frontend/src/app/dashboard/page.tsx` - Agregado menú Admin

---

## Cómo usar

1. Iniciar sesión con el usuario admin: `mono660617Luis`
2. En el sidebar aparecerá la opción "Admin"
3. Desde allí se pueden ver todas las empresas, sus estadísticas y editarlas

