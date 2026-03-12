import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { CompaniesModule } from './companies/companies.module';
import { SalesModule } from './sales/sales.module';
import { ProductsModule } from './products/products.module';
import { ExpensesModule } from './expenses/expenses.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { PredictionsModule } from './predictions/predictions.module';
import { RecommendationsModule } from './recommendations/recommendations.module';
import { RisksModule } from './risks/risks.module';
import { AiAgentModule } from './ai-agent/ai-agent.module';
import { AlertsModule } from './alerts/alerts.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    // Config
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    
    // Database
    PrismaModule,
    
    // Auth
    AuthModule,
    
    // Core
    UsersModule,
    CompaniesModule,
    
    // Business
    SalesModule,
    ProductsModule,
    ExpensesModule,
    DashboardModule,
    AnalyticsModule,
    PredictionsModule,
    RecommendationsModule,
    RisksModule,
    
    // AI Agent
    AiAgentModule,
    
    // Smart Alerts
    AlertsModule,
  ],
  providers: [],
})
export class AppModule {}

