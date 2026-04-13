# SmartBiz - SaaS Platform for Business Intelligence

SmartBiz es una plataforma SaaS diseñada para ayudar a empresas pequenas y medianas a analizar sus ventas, predecir demanda, optimizar inventario, detectar gastos innecesarios y evaluar riesgos del negocio usando inteligencia artificial.

## Vistas de la Plataforma

### Inicio

![Inicio SmartBiz](docs/images/Inicio-preview.png)

### Login

![Login SmartBiz](docs/images/Login-preview.png)

### Dashboard

![Dashboard SmartBiz](docs/images/analisis-preview.png)


> Nota: estas son previews para el README. Puedes reemplazarlas por capturas reales manteniendo los mismos nombres de archivo en `docs/images/`.

## Caracteristicas Principales

- **Gestion de Empresas**: Registro y administracion de negocios
- **Dashboard Inteligente**: Panel principal con metricas en tiempo real
- **Gestion de Ventas**: Registro manual e importacion CSV
- **Analisis Inteligente**: Insights automaticos con IA
- **Prediccion de Ventas**: Pronosticos de 30/60/90 dias
- **Recomendaciones de Inventario**: Sugerencias de compra
- **Deteccion de Gastos**: Identificacion de gastos innecesarios
- **Analisis de Riesgos**: Business Health Score

## Tech Stack

### Backend
- Node.js + NestJS
- PostgreSQL + Prisma
- JWT Authentication
- Redis Cache

### Frontend
- Next.js 14 (React)
- TypeScript
- TailwindCSS
- Zustand (State Management)
- Recharts (Data Visualization)

## Requisitos Previos

- Node.js 18+
- Docker y Docker Compose
- PostgreSQL 15+ (opcional, usando Docker)
- Redis (opcional, usando Docker)

## Instalacion

### 1. Clonar el repositorio

```bash
cd smartbiz
```

### 2. Configurar variables de entorno

Copia el archivo de ejemplo y configura tus variables:

```bash
# Backend
cp backend/.env.example backend/.env

# Edita el archivo .env con tus configuraciones
```

### 3. Usando Docker Compose (Recomendado)

```bash
# Iniciar todos los servicios
docker-compose up -d

# Ver logs
docker-compose logs -f
```

### 4. Desarrollo Local (Sin Docker)

#### Backend

```bash
cd backend

# Instalar dependencias
npm install

# Generar cliente Prisma
npm run prisma:generate

# Ejecutar migraciones
npm run prisma:migrate

# Iniciar servidor de desarrollo
npm run start:dev
```

#### Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

## Estructura del Proyecto

```
smartbiz/
├── backend/                  # API NestJS
│   ├── src/
│   │   ├── auth/           # Modulo de autenticacion
│   │   ├── users/          # Gestion de usuarios
│   │   ├── companies/     # Gestion de empresas
│   │   ├── sales/         # Gestion de ventas
│   │   ├── products/      # Gestion de productos
│   │   ├── expenses/      # Gestion de gastos
│   │   ├── dashboard/     # Datos del dashboard
│   │   ├── analytics/    # Analisis inteligente
│   │   ├── predictions/   # Predicciones AI
│   │   ├── recommendations/ # Recomendaciones
│   │   └── risks/         # Evaluacion de riesgos
│   └── prisma/            # Esquema de base de datos
│
├── frontend/               # Aplicacion Next.js
│   ├── src/
│   │   ├── app/          # Páginas de Next.js
│   │   ├── components/   # Componentes reutilizables
│   │   ├── lib/          # Utilidades y API
│   │   └── stores/       # Zustand stores
│
└── docker-compose.yml     # Configuracion Docker
```

## API Endpoints

### Autenticacion
- `POST /api/auth/register` - Registro de usuario
- `POST /api/auth/login` - Inicio de sesion
- `GET /api/auth/profile` - Perfil de usuario

### Empresas
- `POST /api/companies` - Crear empresa
- `GET /api/companies` - Listar empresas
- `GET /api/companies/:id` - Ver empresa
- `PUT /api/companies/:id` - Actualizar empresa

### Ventas
- `POST /api/sales` - Crear venta
- `GET /api/sales` - Listar ventas
- `POST /api/sales/import` - Importar CSV

### Gastos
- `POST /api/expenses` - Crear gasto
- `GET /api/expenses` - Listar gastos

### Dashboard
- `GET /api/dashboard/summary` - Resumen
- `GET /api/dashboard/charts` - Datos para graficos
- `GET /api/dashboard/alerts` - Alertas

### Analisis
- `GET /api/analytics/sales` - Analisis de ventas
- `GET /api/analytics/growth` - Metricas de crecimiento
- `GET /api/analytics/insights` - Insights AI

### Predicciones
- `GET /api/predictions/sales` - Predicciones de ventas
- `POST /api/predictions/generate` - Generar predicciones

### Riesgos
- `GET /api/risks` - Evaluaciones de riesgo
- `GET /api/risks/health-score` - Score de salud

## Desarrollo

### Comandos utiles

```bash
# Backend
npm run start:dev        # Desarrollo
npm run build            # Produccion
npm run lint             # Linting
npm run prisma:studio    # Studio Prisma

# Frontend
npm run dev              # Desarrollo
npm run build            # Produccion
npm run lint             # Linting
```

### Docker

```bash
# Desarrollo con hot-reload
docker-compose up

# Produccion
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Limpiar contenedores
docker-compose down -v
```

## Roadmap

### Fase 1 - MVP (Completado)
- Sistema de autenticacion
- Gestion de empresas
- Registro de ventas y gastos
- Dashboard basico
- Graficos simples

### Fase 2 - Inteligencia (En desarrollo)
- Modulo de predicciones AI
- Generacion de insights
- Motor de recomendaciones
- Evaluacion de riesgos

### Fase 3 - Escala
- Proveedores OAuth
- Integraciones API (Stripe, Shopify)
- Analisis avanzado
- Soporte multi-idioma

## Contribucion

1. Fork el repositorio
2. Crea una rama (`git checkout -b feature/amazing-feature`)
3. Commit tus cambios (`git commit -m 'Add amazing feature'`)
4. Push a la rama (`git push origin feature/amazing-feature`)
5. Abre un Pull Request

## Licencia

MIT License - consulta el archivo LICENSE para mas detalles.

## Contacto

- Website: https://smartbiz.app
- Email: contacto@smartbiz.app

---
# prueba-project
