import { Module } from '@nestjs/common';
import { StripeController, StripeWebhookController } from '@/stripe/stripe.controller';
import { StripeService } from '@/stripe/stripe.service';
import { PrismaModule } from '@/prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [StripeController, StripeWebhookController],
  providers: [StripeService],
  exports: [StripeService]
})
export class StripeModule {}

