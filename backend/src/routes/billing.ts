/**
 * CalifyUltimate - Billing Routes
 * Stripe and bank account payment integration
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(requireOrganization);

// ============================================
// GET SUBSCRIPTION PLANS
// ============================================

/**
 * GET /api/billing/plans
 * Get available subscription plans
 */
router.get('/plans', async (req: Request, res: Response): Promise<void> => {
  try {
    const plans = [
      {
        id: 'FREE',
        name: 'Free Trial',
        price: 0,
        interval: 'MONTHLY',
        features: {
          maxUsers: 1,
          maxPhoneNumbers: 1,
          maxCallMinutes: 100,
          maxAICalls: 50,
        },
        stripePriceId: null,
      },
      {
        id: 'STARTER',
        name: 'Starter',
        price: 49,
        interval: 'MONTHLY',
        features: {
          maxUsers: 5,
          maxPhoneNumbers: 2,
          maxCallMinutes: 1000,
          maxAICalls: 500,
        },
        stripePriceId: process.env.STRIPE_STARTER_PRICE_ID,
      },
      {
        id: 'PROFESSIONAL',
        name: 'Professional',
        price: 149,
        interval: 'MONTHLY',
        features: {
          maxUsers: 20,
          maxPhoneNumbers: 10,
          maxCallMinutes: 5000,
          maxAICalls: 2000,
        },
        stripePriceId: process.env.STRIPE_PROFESSIONAL_PRICE_ID,
      },
      {
        id: 'ENTERPRISE',
        name: 'Enterprise',
        price: 499,
        interval: 'MONTHLY',
        features: {
          maxUsers: -1, // Unlimited
          maxPhoneNumbers: -1,
          maxCallMinutes: -1,
          maxAICalls: -1,
        },
        stripePriceId: process.env.STRIPE_ENTERPRISE_PRICE_ID,
      },
    ];

    res.json({
      success: true,
      data: { plans },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch plans',
    });
  }
});

// ============================================
// CREATE/UPDATE SUBSCRIPTION
// ============================================

/**
 * POST /api/billing/subscribe
 * Create or update subscription (admin only)
 */
router.post('/subscribe', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { plan, paymentMethodId, billingInterval = 'MONTHLY' } = req.body;

    if (!['STARTER', 'PROFESSIONAL', 'ENTERPRISE'].includes(plan)) {
      res.status(400).json({
        success: false,
        error: 'Invalid plan selected',
      });
      return;
    }

    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: { subscription: true },
    });

    if (!org) {
      res.status(404).json({
        success: false,
        error: 'Organization not found',
      });
      return;
    }

    // Plan limits
    const planLimits: any = {
      STARTER: { maxUsers: 5, maxPhoneNumbers: 2, maxCallMinutes: 1000, maxAICalls: 500, price: 49 },
      PROFESSIONAL: { maxUsers: 20, maxPhoneNumbers: 10, maxCallMinutes: 5000, maxAICalls: 2000, price: 149 },
      ENTERPRISE: { maxUsers: 9999, maxPhoneNumbers: 9999, maxCallMinutes: 999999, maxAICalls: 999999, price: 499 },
    };

    const limits = planLimits[plan];

    // TODO: Integrate with Stripe
    // const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    //
    // // Create or retrieve customer
    // if (!org.subscription?.stripeCustomerId) {
    //   const customer = await stripe.customers.create({
    //     email: org.contactEmail,
    //     metadata: { organizationId: org.id },
    //   });
    //   stripeCustomerId = customer.id;
    // }
    //
    // // Attach payment method
    // await stripe.paymentMethods.attach(paymentMethodId, {
    //   customer: stripeCustomerId,
    // });
    //
    // // Create subscription
    // const stripeSubscription = await stripe.subscriptions.create({
    //   customer: stripeCustomerId,
    //   items: [{ price: process.env[`STRIPE_${plan}_PRICE_ID`] }],
    //   default_payment_method: paymentMethodId,
    // });

    // Update or create subscription
    const subscription = await req.db.subscription.upsert({
      where: { id: org.subscription?.id || 'new-id' },
      create: {
        plan,
        status: 'ACTIVE',
        billingInterval,
        pricePerMonth: limits.price,
        maxUsers: limits.maxUsers,
        maxPhoneNumbers: limits.maxPhoneNumbers,
        maxCallMinutes: limits.maxCallMinutes,
        maxAICalls: limits.maxAICalls,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
      update: {
        plan,
        status: 'ACTIVE',
        billingInterval,
        pricePerMonth: limits.price,
        maxUsers: limits.maxUsers,
        maxPhoneNumbers: limits.maxPhoneNumbers,
        maxCallMinutes: limits.maxCallMinutes,
        maxAICalls: limits.maxAICalls,
      },
    });

    // Link to organization if new
    if (!org.subscriptionId) {
      await req.db.organization.update({
        where: { id: org.id },
        data: { subscriptionId: subscription.id },
      });
    }

    res.json({
      success: true,
      data: { subscription },
      message: 'Integrate Stripe for real payment processing',
    });
  } catch (error) {
    console.error('Subscribe error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create subscription',
    });
  }
});

// ============================================
// ADD PAYMENT METHOD
// ============================================

/**
 * POST /api/billing/payment-method
 * Add card or bank account (admin only)
 */
router.post('/payment-method', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { type, paymentMethodId, bankAccountDetails } = req.body;

    if (!['CARD', 'BANK_ACCOUNT'].includes(type)) {
      res.status(400).json({
        success: false,
        error: 'Invalid payment method type',
      });
      return;
    }

    // TODO: Integrate with Stripe
    // const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    //
    // if (type === 'CARD') {
    //   // Attach card payment method
    //   await stripe.paymentMethods.attach(paymentMethodId, {
    //     customer: stripeCustomerId,
    //   });
    // } else if (type === 'BANK_ACCOUNT') {
    //   // Setup ACH/Bank transfer
    //   const bankAccount = await stripe.customers.createSource(stripeCustomerId, {
    //     source: bankAccountDetails.token,
    //   });
    // }

    res.json({
      success: true,
      message: 'Payment method added successfully',
      note: 'Integrate Stripe for real payment processing',
    });
  } catch (error) {
    console.error('Add payment method error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add payment method',
    });
  }
});

// ============================================
// GET INVOICES
// ============================================

/**
 * GET /api/billing/invoices
 * Get payment history
 */
router.get('/invoices', async (req: Request, res: Response): Promise<void> => {
  try {
    const { limit = '20', offset = '0' } = req.query;

    const [invoices, total] = await Promise.all([
      req.db.payment.findMany({
        where: { organizationId: req.user!.organizationId! },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
      }),
      req.db.payment.count({
        where: { organizationId: req.user!.organizationId! },
      }),
    ]);

    res.json({
      success: true,
      data: {
        invoices,
        pagination: {
          total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
        },
      },
    });
  } catch (error) {
    console.error('Get invoices error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch invoices',
    });
  }
});

// ============================================
// CANCEL SUBSCRIPTION
// ============================================

/**
 * POST /api/billing/cancel
 * Cancel current subscription (admin only)
 */
router.post('/cancel', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: { subscription: true },
    });

    if (!org?.subscription) {
      res.status(404).json({
        success: false,
        error: 'No active subscription',
      });
      return;
    }

    // TODO: Cancel in Stripe
    // const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    // if (org.subscription.stripeSubscriptionId) {
    //   await stripe.subscriptions.cancel(org.subscription.stripeSubscriptionId);
    // }

    await req.db.subscription.update({
      where: { id: org.subscription.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    res.json({
      success: true,
      message: 'Subscription cancelled successfully',
    });
  } catch (error) {
    console.error('Cancel subscription error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel subscription',
    });
  }
});

// ============================================
// STRIPE WEBHOOK
// ============================================

/**
 * POST /api/billing/webhook
 * Handle Stripe webhook events
 */
router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
  try {
    // TODO: Verify Stripe signature
    // const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    // const sig = req.headers['stripe-signature'];
    // const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);

    // Handle different event types
    // switch (event.type) {
    //   case 'payment_intent.succeeded':
    //     // Handle successful payment
    //     break;
    //   case 'payment_intent.payment_failed':
    //     // Handle failed payment
    //     break;
    //   case 'customer.subscription.updated':
    //     // Handle subscription update
    //     break;
    // }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({
      success: false,
      error: 'Webhook processing failed',
    });
  }
});

export default router;
