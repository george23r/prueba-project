# SmartBiz - Technical Specification

## 1. Project Overview

**Project Name:** SmartBiz  
**Type:** SaaS Platform for Business Intelligence  
**Core Functionality:** AI-powered platform for sales analysis, demand prediction, inventory optimization, expense detection, and business risk evaluation.  
**Target Users:** Small and medium business owners who need data-driven decision making.

---

## 2. Architecture

### 2.1 System Architecture
- **Pattern:** Modular Monolith with Microservices-ready structure
- **API Style:** REST API with GraphQL optional
- **Authentication:** JWT + OAuth2 (Google, GitHub)
- **Caching:** Redis for sessions and frequently accessed data
- **Containerization:** Docker with docker-compose

### 2.2 Tech Stack

#### Backend
| Technology | Purpose |
|------------|---------|
| Node.js 18+ | Runtime |
| NestJS | Framework |
| PostgreSQL 15+ | Primary Database |
| Prisma | ORM |
| Redis | Cache |
| JWT | Authentication |
| bcrypt | Password hashing |
| class-validator | DTO validation |

#### Frontend
| Technology | Purpose |
|------------|---------|
| Next.js 14 | Framework |
| React 18 | UI Library |
| TypeScript | Language |
| TailwindCSS | Styling |
| ShadCN UI | Component Library |
| Zustand | State Management |
| Recharts | Data Visualization |
| React Hook Form | Form Handling |

---

## 3. Database Schema

### 3.1 Entity Relationship Diagram

```
Users (1) ─────< (N) Companies
Companies (1) ─< (N) Sales
Companies (1) ─< (N) Expenses
Companies (1) ─< (N) Predictions
Companies (1) ─< (N) Insights
Companies (1) ─< (N) Products
```

### 3.2 Tables Definition

#### Users
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| email | VARCHAR(255) | unique, not null |
| password | VARCHAR(255) | not null (hashed) |
| name | VARCHAR(100) | not null |
| avatar | VARCHAR(500) | nullable |
| role | ENUM | 'USER', 'ADMIN' |
| createdAt | TIMESTAMP | default now |
| updatedAt | TIMESTAMP | updated on change |

#### Companies
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| userId | UUID | FK → Users.id |
| name | VARCHAR(255) | not null |
| industry | ENUM | see industries list |
| size | ENUM | 'MICRO', 'SMALL', 'MEDIUM', 'LARGE' |
| currency | VARCHAR(3) | ISO code (USD, EUR, etc.) |
| country | VARCHAR(100) | country name |
| businessHealthScore | DECIMAL(5,2) | 0-100 |
| createdAt | TIMESTAMP | default now |
| updatedAt | TIMESTAMP | updated on change |

#### Sales
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| productId | UUID | FK → Products.id (nullable) |
| quantity | INTEGER | not null |
| unitPrice | DECIMAL(12,2) | not null |
| totalPrice | DECIMAL(12,2) | computed |
| channel | ENUM | 'ONLINE', 'OFFLINE', 'BOTH' |
| customerName | VARCHAR(255) | nullable |
| notes | TEXT | nullable |
| date | DATE | not null |
| createdAt | TIMESTAMP | default now |

#### Products
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| name | VARCHAR(255) | not null |
| sku | VARCHAR(50) | unique per company |
| category | VARCHAR(100) | nullable |
| costPrice | DECIMAL(12,2) | nullable |
| sellingPrice | DECIMAL(12,2) | not null |
| currentStock | INTEGER | default 0 |
| minStock | INTEGER | default 10 |
| maxStock | INTEGER | default 100 |
| createdAt | TIMESTAMP | default now |

#### Expenses
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| category | ENUM | see expense categories |
| description | VARCHAR(500) | nullable |
| amount | DECIMAL(12,2) | not null |
| isRecurring | BOOLEAN | default false |
| recurringPeriod | ENUM | 'DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY' |
| date | DATE | not null |
| createdAt | TIMESTAMP | default now |

#### Predictions
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| type | ENUM | 'SALES', 'DEMAND', 'REVENUE' |
| predictedValue | DECIMAL(12,2) | not null |
| confidence | DECIMAL(5,2) | 0-100 |
| period | ENUM | '7_DAYS', '30_DAYS', '60_DAYS', '90_DAYS' |
| startDate | DATE | not null |
| endDate | DATE | not null |
| probability | DECIMAL(5,2) | growth probability |
| createdAt | TIMESTAMP | default now |

#### Insights
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| type | ENUM | 'WARNING', 'OPPORTUNITY', 'INFO', 'ALERT' |
| category | ENUM | 'SALES', 'EXPENSE', 'INVENTORY', 'RISK' |
| title | VARCHAR(255) | not null |
| message | TEXT | not null |
| metric | DECIMAL(12,2) | related metric |
| previousMetric | DECIMAL(12,2) | comparison value |
| isRead | BOOLEAN | default false |
| createdAt | TIMESTAMP | default now |

#### RiskAssessments
| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, unique |
| companyId | UUID | FK → Companies.id |
| type | ENUM | 'SALES_DECLINE', 'CONCENTRATION', 'EXPENSE', 'CASH_FLOW' |
| severity | ENUM | 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL' |
| score | DECIMAL(5,2) | 0-100 risk score |
| description | TEXT | not null |
| recommendation | TEXT | not null |
| createdAt | TIMESTAMP | default now |

### 3.3 Enums

```
prisma
enum Industry {
  RETAIL
  WHOLESALE
  MANUFACTURING
  SERVICES
  FOOD_BEVERAGE
  HEALTHCARE
  TECHNOLOGY
  EDUCATION
  REAL_ESTATE
  OTHER
}

enum CompanySize {
  MICRO      // 1-10 employees
  SMALL      // 11-50 employees
  MEDIUM     // 51-200 employees
  LARGE      // 201+ employees
}

enum SaleChannel {
  ONLINE
  OFFLINE
  BOTH
}

enum ExpenseCategory {
  RENT
  UTILITIES
  SALARIES
  MARKETING
  SUPPLIES
  EQUIPMENT
  INSURANCE
  TAXES
  SOFTWARE
  TRAVEL
  MAINTENANCE
  OTHER
}

enum RecurringPeriod {
  DAILY
  WEEKLY
  MONTHLY
  YEARLY
}

enum PredictionPeriod {
  WEEK
  MONTH
  QUARTER
}

enum InsightType {
  WARNING
  OPPORTUNITY
  INFO
  ALERT
}

enum InsightCategory {
  SALES
  EXPENSE
  INVENTORY
  RISK
}

enum RiskSeverity {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum RiskType {
  SALES_DECLINE
  CONCENTRATION
  EXPENSE
  CASH_FLOW
}
```

---

## 4. API Endpoints

### 4.1 Auth Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /auth/register | Register new user |
| POST | /auth/login | Login user |
| POST | /auth/refresh | Refresh access token |
| POST | /auth/logout | Logout user |
| GET | /auth/profile | Get current user |

### 4.2 Company Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /companies | Create company |
| GET | /companies | List user's companies |
| GET | /companies/:id | Get company details |
| PUT | /companies/:id | Update company |
| DELETE | /companies/:id | Delete company |

### 4.3 Sales Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /sales | Create sale |
| GET | /sales | List sales (with filters) |
| GET | /sales/:id | Get sale details |
| PUT | /sales/:id | Update sale |
| DELETE | /sales/:id | Delete sale |
| POST | /sales/import | Import CSV data |

### 4.4 Products Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /products | Create product |
| GET | /products | List products |
| GET | /products/:id | Get product details |
| PUT | /products/:id | Update product |
| DELETE | /products/:id | Delete product |

### 4.5 Expenses Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /expenses | Create expense |
| GET | /expenses | List expenses |
| GET | /expenses/:id | Get expense details |
| PUT | /expenses/:id | Update expense |
| DELETE | /expenses/:id | Delete expense |

### 4.6 Dashboard Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /dashboard/summary | Get dashboard summary |
| GET | /dashboard/charts | Get chart data |
| GET | /dashboard/alerts | Get active alerts |

### 4.7 Analytics Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /analytics/sales | Sales analytics |
| GET | /analytics/expenses | Expense analytics |
| GET | /analytics/growth | Growth metrics |
| GET | /analytics/insights | Get AI insights |

### 4.8 Predictions Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /predictions/sales | Get sales predictions |
| GET | /predictions/demand | Get demand predictions |
| POST | /predictions/generate | Trigger prediction generation |

### 4.9 Recommendations Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /recommendations/inventory | Inventory recommendations |
| GET | /recommendations/expenses | Expense recommendations |
| GET | /recommendations/pricing | Pricing recommendations |

### 4.10 Risks Module
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /risks | Get risk assessments |
| GET | /risks/health-score | Get business health score |

---

## 5. Frontend Structure

### 5.1 Pages
```
/                           - Landing Page
/login                     - Login
/register                  - Register
/dashboard                 - Main Dashboard
/sales                     - Sales Management
/sales/new                 - New Sale
/expenses                  - Expenses Management
/expenses/new              - New Expense
/products                  - Products Management
/analytics                 - Analytics
/predictions               - AI Predictions
/recommendations           - AI Recommendations
/settings                  - Company Settings
/settings/profile          - User Profile
```

### 5.2 Components

#### Layout
- Sidebar
- Header
- MainContent
- PageContainer

#### Dashboard
- SummaryCards
- SalesChart
- RevenueChart
- AlertsPanel
- PredictionChart
- HealthScoreGauge

#### Sales
- SalesTable
- SalesForm
- SalesFilters
- SalesImport
- SalesSummary

#### Expenses
- ExpenseTable
- ExpenseForm
- ExpenseCategories

#### Analytics
- GrowthChart
- TrendAnalysis
- TopProducts
- SeasonalityChart

#### Common
- Button
- Input
- Select
- DatePicker
- Modal
- Table
- Card
- Badge
- Alert

---

## 6. AI/ML Modules

### 6.1 Prediction Engine
- **Algorithm:** Time Series Analysis (ARIMA/Prophet-like)
- **Input:** Historical sales data
- **Output:** Sales forecast for 7/30/60/90 days
- **Metrics:** Confidence interval, growth probability

### 6.2 Insight Generator
- **Analysis Types:**
  - Sales trend detection
  - Product performance
  - Expense anomaly detection
  - Seasonal patterns
- **Output:** Natural language insights

### 6.3 Recommendation Engine
- **Inventory Recommendations:**
  - Reorder point calculation
  - Safety stock analysis
  - Lead time consideration
- **Expense Recommendations:**
  - Anomaly detection
  - Cost optimization suggestions

### 6.4 Risk Assessment
- **Risk Types:**
  - Sales concentration risk
  - Expense ratio risk
  - Cash flow risk
  - Inventory risk
- **Output:** Risk score and recommendations

---

## 7. UI/UX Design

### 7.1 Color Palette
```
css
:root {
  /* Primary */
  --primary-50: #eff6ff;
  --primary-100: #dbeafe;
  --primary-200: #bfdbfe;
  --primary-300: #93c5fd;
  --primary-400: #60a5fa;
  --primary-500: #3b82f6;
  --primary-600: #2563eb;
  --primary-700: #1d4ed8;
  --primary-800: #1e40af;
  --primary-900: #1e3a8a;

  /* Success */
  --success: #10b981;
  --success-light: #d1fae5;

  /* Warning */
  --warning: #f59e0b;
  --warning-light: #fef3c7;

  /* Danger */
  --danger: #ef4444;
  --danger-light: #fee2e2;

  /* Neutral */
  --gray-50: #f9fafb;
  --gray-100: #f3f4f6;
  --gray-200: #e5e7eb;
  --gray-300: #d1d5db;
  --gray-400: #9ca3af;
  --gray-500: #6b7280;
  --gray-600: #4b5563;
  --gray-700: #374151;
  --gray-800: #1f2937;
  --gray-900: #111827;
}
```

### 7.2 Typography
- **Font Family:** Inter (primary), Geist (monospace for numbers)
- **Headings:** 
  - H1: 32px/40px, font-weight: 700
  - H2: 24px/32px, font-weight: 600
  - H3: 20px/28px, font-weight: 600
  - H4: 16px/24px, font-weight: 600
- **Body:** 14px/20px, font-weight: 400
- **Small:** 12px/16px, font-weight: 400

### 7.3 Spacing System
- Base unit: 4px
- Spacing scale: 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64

### 7.4 Border Radius
- Small: 4px
- Default: 8px
- Large: 12px
- XL: 16px
- Full: 9999px

---

## 8. Acceptance Criteria

### 8.1 Authentication
- [ ] User can register with email/password
- [ ] User can login and receive JWT token
- [ ] Protected routes require valid token
- [ ] Token refresh works correctly

### 8.2 Company Management
- [ ] User can create a company
- [ ] User can view company details
- [ ] User can update company information

### 8.3 Sales Management
- [ ] User can record sales manually
- [ ] User can import sales from CSV
- [ ] Sales list displays with filters
- [ ] Sales can be edited/deleted

### 8.4 Expense Management
- [ ] User can record expenses
- [ ] Expenses categorized correctly
- [ ] Expense list displays with filters

### 8.5 Dashboard
- [ ] Shows total sales, expenses, profit
- [ ] Displays sales trend chart
- [ ] Shows active alerts
- [ ] Business health score visible

### 8.6 Analytics
- [ ] Sales growth percentage displayed
- [ ] Top products listed
- [ ] AI insights generated in natural language

### 8.7 Predictions
- [ ] Sales prediction for 30/60/90 days
- [ ] Growth probability shown
- [ ] Alert for predicted sales decline

### 8.8 Recommendations
- [ ] Inventory reorder suggestions
- [ ] Expense optimization tips

### 8.9 Risk Assessment
- [ ] Business health score (0-100)
- [ ] Risk factors identified
- [ ] Recommendations for risk mitigation

---

## 9. Project Structure

```
smartbiz/
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── companies/
│   │   ├── sales/
│   │   ├── products/
│   │   ├── expenses/
│   │   ├── dashboard/
│   │   ├── analytics/
│   │   ├── predictions/
│   │   ├── recommendations/
│   │   ├── risks/
│   │   ├── common/
│   │   ├── config/
│   │   └── main.ts
│   ├── prisma/
│   │   └── schema.prisma
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── types/
│   │   └── styles/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## 10. Roadmap

### Phase 1 - MVP (4 weeks)
- [ ] Authentication system
- [ ] Company CRUD
- [ ] Sales management (CRUD + CSV import)
- [ ] Expense management (CRUD)
- [ ] Basic dashboard
- [ ] Basic charts

### Phase 2 - Intelligence (4 weeks)
- [ ] AI prediction module
- [ ] Insight generation
- [ ] Recommendation engine
- [ ] Risk assessment

### Phase 3 - Scale (4 weeks)
- [ ] OAuth providers
- [ ] API integrations (Stripe, Shopify)
- [ ] Advanced analytics
- [ ] Multi-language support

---

**Document Version:** 1.0  
**Last Updated:** 2024  
**Status:** Approved for Development
