import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { PlanLimits } from '../common/plan-limits';
import {
  SubscriptionPlan as PrismaSubscriptionPlan,
  SubscriptionStatus as PrismaSubscriptionStatus,
} from '@prisma/client';

export enum SubscriptionPlan {
  FREE = 'FREE',
  PRO = 'PRO',
  BUSINESS = 'BUSINESS'
}

export enum SubscriptionStatus {
  TRIAL = 'TRIALING',
  ACTIVE = 'ACTIVE',
  PAST_DUE = 'PAST_DUE',
  CANCELED = 'CANCELED',
  INCOMPLETE = 'INCOMPLETE',
  INCOMPLETE_EXPIRED = 'INCOMPLETE_EXPIRED',
  UNPAID = 'UNPAID',
}

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimits> = {
  FREE: {
    companies: 1,
    salesPerMonth: 100,
    products: 50,
    aiFeatures: false,
    teamMembers: 1,
    exportData: false,
    advancedAnalytics: false
  },
  PRO: {
    companies: 5,
    salesPerMonth: 1000,
    products: 500,
    aiFeatures: true,
    teamMembers: 3,
    exportData: true,
    advancedAnalytics: true
  },
  BUSINESS: {
    companies: 25,
    salesPerMonth: 10000,
    products: 5000,
    aiFeatures: true,
    teamMembers: 10,
    exportData: true,
    advancedAnalytics: true
  }
};

@Injectable()
export class StripeService {
  private stripe: Stripe;
  private readonly logger = new Logger(StripeService.name);

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
  ) {
    const stripeKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!stripeKey) {
      throw new Error('STRIPE_SECRET_KEY not configured');
    }
    this.stripe = new Stripe(stripeKey, {
      apiVersion: '2026-02-25.clover',
    });
  }

  async createCheckoutSession(
    plan: SubscriptionPlan,
    email: string,
    userId: string,
  ) {
    // Ensure user has Stripe customer ID
    let user = (await this.prisma.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true },
    })) as any;

    if (!user?.stripeCustomerId) {
      const customer = await this.stripe.customers.create({
        email,
        metadata: { userId },
      });

      user = await this.prisma.user.update({
        where: { id: userId },
        data: { stripeCustomerId: customer.id },
        select: { stripeCustomerId: true },
      });
    }

    const priceId = this.configService.get<string>(`STRIPE_PRICE_${plan}`);

    if (!priceId) {
      throw new BadRequestException(`Price ID not configured for plan ${plan}`);
    }

    const session = await this.stripe.checkout.sessions.create({
      customer: user!.stripeCustomerId,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${process.env.FRONTEND_URL}/billing?success=true`,
      cancel_url: `${process.env.FRONTEND_URL}/pricing`,
      subscription_data: {
        trial_period_days: 7,
        metadata: { userId },
      },
    });

    return { sessionId: session.id };
  }

  async createCustomerPortalSession(
    customerId: string,
    returnUrl: string,
  ) {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return { url: session.url };
  }

  async handleWebhook(signature: string, rawBody: string) {
    const webhookSecret = this.configService.get('STRIPE_WEBHOOK_SECRET');
    
    let event;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret!,
      );
    } catch (err: any) {
      this.logger.warn(`Webhook signature verification failed: ${err.message}`);
      throw new BadRequestException('Invalid signature');
    }

    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await this.handleSubscriptionUpdate(event.data.object as Stripe.Subscription);
        break;
      case 'invoice.payment_succeeded':
        await this.handlePaymentSuccess(event.data.object as Stripe.Invoice);
        break;
      case 'invoice.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;
      default:
        this.logger.log(`Unhandled event type: ${event.type}`);
    }

    return { received: true };
  }

  private async handleSubscriptionUpdate(subscription: Stripe.Subscription) {
    const userId = subscription.metadata.userId;
    if (!userId) return;

    const status = this.mapStripeStatus(subscription.status);
    const plan =
      (subscription.items.data[0]?.price?.metadata?.plan as SubscriptionPlan | undefined) ||
      SubscriptionPlan.FREE;
    const currentPeriodEndTs = subscription.items.data[0]?.current_period_end;

    await this.prisma.subscription.upsert({
      where: { userId },
      update: {
        status: status as PrismaSubscriptionStatus,
        plan: plan as PrismaSubscriptionPlan,
        stripeSubscriptionId: subscription.id,
        currentPeriodEnd: currentPeriodEndTs
          ? new Date(currentPeriodEndTs * 1000)
          : null,
        canceledAt: subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000)
          : null,
      },
      create: {
        userId,
        status: status as PrismaSubscriptionStatus,
        plan: plan as PrismaSubscriptionPlan,
        stripeSubscriptionId: subscription.id,
        currentPeriodEnd: currentPeriodEndTs
          ? new Date(currentPeriodEndTs * 1000)
          : null,
      },
    });
  }

  private async handlePaymentSuccess(invoice: Stripe.Invoice) {
    const subscriptionRef = invoice.parent?.subscription_details?.subscription;
    const subscriptionId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id;
    if (!subscriptionId) return;
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    await this.handleSubscriptionUpdate(subscription as Stripe.Subscription);
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    // Move to PAST_DUE after 5 failed payments (grace period)
    const subscriptionRef = invoice.parent?.subscription_details?.subscription;
    const subscriptionId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id;
    if (!subscriptionId) return;
    const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    
    if (subscription.status === 'active') {
      await this.stripe.subscriptions.update(subscriptionId, {
        payment_behavior: 'allow_incomplete',
        payment_settings: { payment_method_options: { card: { request_three_d_secure: 'any' } } }
      });
    }
  }

  private mapStripeStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
    switch (status) {
      case 'trialing': return SubscriptionStatus.TRIAL;
      case 'active': return SubscriptionStatus.ACTIVE;
      case 'past_due': return SubscriptionStatus.PAST_DUE;
      case 'canceled': return SubscriptionStatus.CANCELED;
      case 'incomplete': return SubscriptionStatus.INCOMPLETE;
      case 'incomplete_expired': return SubscriptionStatus.INCOMPLETE_EXPIRED;
      case 'unpaid': return SubscriptionStatus.UNPAID;
      default: return SubscriptionStatus.PAST_DUE;
    }
  }

  getPlanLimits(plan: SubscriptionPlan): PlanLimits {
    return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
  }
}

