import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards, Req, Headers } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { StripeService } from './stripe.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCheckoutSessionDto, CreatePortalSessionDto } from './dto';

@ApiTags('Stripe')
@Controller('stripe')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
export class StripeController {
  constructor(
    private stripeService: StripeService,
    private prisma: PrismaService
  ) {}

  @Post('checkout')
  @ApiOperation({ summary: 'Create Stripe checkout session' })
  @ApiResponse({ status: 201, description: 'Checkout session created' })
  async createCheckoutSession(
    @Req() req: any,
    @Body() dto: CreateCheckoutSessionDto
  ) {
    const userId = req.user.sub;
    return this.stripeService.createCheckoutSession(dto.plan as any, dto.email, userId);
  }

  @Post('portal')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create Stripe customer portal session' })
  @ApiResponse({ status: 200, description: 'Portal session created' })
  async createPortalSession(
    @Req() req: any,
    @Body() dto: CreatePortalSessionDto
  ) {
    const userId = req.user.sub;
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { 
        id: true,
        stripeCustomerId: true 
      }
    });

    if (!user?.stripeCustomerId) {
      throw new Error('No Stripe customer ID found');
    }

    return this.stripeService.createCustomerPortalSession(user.stripeCustomerId, dto.returnUrl);
  }
}

// Separate controller for webhook (no auth - Stripe uses signature verification)
@ApiTags('Stripe Webhook')
@Controller('stripe')
export class StripeWebhookController {
  constructor(private stripeService: StripeService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint() // Hide from Swagger docs
  @ApiOperation({ summary: 'Handle Stripe webhook events (signature verified)' })
  @ApiResponse({ status: 200, description: 'Webhook processed' })
  async handleWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('stripe-signature') signature: string,
  ) {
    const rawBody = req.rawBody?.toString() || JSON.stringify(req.body);
    return this.stripeService.handleWebhook(signature, rawBody);
  }
}

