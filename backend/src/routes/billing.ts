/**
 * CalifyUltimate - Billing Routes
 * Stripe and bank account payment integration
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';
import Stripe from 'stripe';

const router = Router();

// Initialize Stripe - only if we have a real key (not a placeholder)
const stripeKey = process.env.STRIPE_SECRET_KEY;
const isValidStripeKey = stripeKey && stripeKey.startsWith('sk_') && !stripeKey.includes('your_');
const stripe = isValidStripeKey
  ? new Stripe(stripeKey, { apiVersion: '2022-11-15' as const })
  : null;

if (!stripe) {
  console.warn('⚠️  Stripe not configured or invalid key. Subscriptions will work without payment processing.');
} else {
  console.log('✅ Stripe initialized');
}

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
router.get('/plans', async (_req: Request, res: Response): Promise<void> => {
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

    // Stripe integration
    let stripeCustomerId = org.subscription?.stripeCustomerId || null;
    let stripeSubscriptionId = org.subscription?.stripeSubscriptionId || null;

    if (stripe && paymentMethodId) {
      try {
        // Create or retrieve customer
        if (!stripeCustomerId) {
          const customer = await stripe.customers.create({
            email: org.contactEmail || req.user!.email,
            name: org.name,
            metadata: { organizationId: org.id },
          });
          stripeCustomerId = customer.id;
          console.log(`✅ Created Stripe customer: ${stripeCustomerId}`);
        }

        // Attach payment method to customer
        await stripe.paymentMethods.attach(paymentMethodId, {
          customer: stripeCustomerId,
        });

        // Set as default payment method
        await stripe.customers.update(stripeCustomerId, {
          invoice_settings: {
            default_payment_method: paymentMethodId,
          },
        });

        console.log(`✅ Attached payment method to customer`);

        // Get the stripe price ID for the plan
        const stripePriceId = process.env[`STRIPE_${plan}_PRICE_ID`];

        if (!stripePriceId) {
          console.warn(`⚠️  No Stripe price ID configured for plan ${plan}`);
        } else {
          // Cancel existing subscription if upgrading/downgrading
          if (stripeSubscriptionId) {
            await stripe.subscriptions.cancel(stripeSubscriptionId);
            console.log(`✅ Cancelled previous subscription: ${stripeSubscriptionId}`);
          }

          // Create new subscription
          const stripeSubscription = await stripe.subscriptions.create({
            customer: stripeCustomerId,
            items: [{ price: stripePriceId }],
            default_payment_method: paymentMethodId,
            metadata: {
              organizationId: org.id,
              plan: plan,
            },
          });

          stripeSubscriptionId = stripeSubscription.id;
          console.log(`✅ Created Stripe subscription: ${stripeSubscriptionId}`);
        }
      } catch (stripeError: any) {
        console.error('❌ Stripe error:', stripeError.message);
        res.status(400).json({
          success: false,
          error: `Payment processing failed: ${stripeError.message}`,
        });
        return;
      }
    } else if (!stripe) {
      console.warn('⚠️  Stripe not configured, creating subscription without payment processing');
    }

    // Update or create subscription
    let subscription;
    if (org.subscription?.id) {
      // Update existing subscription
      subscription = await req.db.subscription.update({
        where: { id: org.subscription.id },
        data: {
          plan,
          status: 'ACTIVE',
          billingInterval,
          pricePerMonth: limits.price,
          maxUsers: limits.maxUsers,
          maxPhoneNumbers: limits.maxPhoneNumbers,
          maxCallMinutes: limits.maxCallMinutes,
          maxAICalls: limits.maxAICalls,
          stripeCustomerId: stripeCustomerId,
          stripeSubscriptionId: stripeSubscriptionId,
        },
      });
    } else {
      // Create new subscription
      subscription = await req.db.subscription.create({
        data: {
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
          stripeCustomerId: stripeCustomerId,
          stripeSubscriptionId: stripeSubscriptionId,
        },
      });
    }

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
      message: stripe ? 'Subscription created successfully' : 'Subscription created (Stripe not configured)',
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

    if (stripe && org.subscription?.stripeCustomerId) {
      try {
        if (type === 'CARD' && paymentMethodId) {
          // Attach card payment method
          await stripe.paymentMethods.attach(paymentMethodId, {
            customer: org.subscription.stripeCustomerId,
          });

          // Set as default payment method
          await stripe.customers.update(org.subscription.stripeCustomerId, {
            invoice_settings: {
              default_payment_method: paymentMethodId,
            },
          });

          console.log(`✅ Added card payment method for customer ${org.subscription.stripeCustomerId}`);
        } else if (type === 'BANK_ACCOUNT' && bankAccountDetails) {
          // Setup ACH/Bank transfer
          await stripe.customers.createSource(
            org.subscription.stripeCustomerId,
            {
              source: bankAccountDetails.token,
            }
          );

          console.log(`✅ Added bank account for customer ${org.subscription.stripeCustomerId}`);
        }

        res.json({
          success: true,
          message: 'Payment method added successfully',
        });
      } catch (stripeError: any) {
        console.error('❌ Stripe payment method error:', stripeError.message);
        res.status(400).json({
          success: false,
          error: `Failed to add payment method: ${stripeError.message}`,
        });
      }
    } else {
      res.json({
        success: true,
        message: 'Payment method added (Stripe not configured)',
        note: 'Configure Stripe for real payment processing',
      });
    }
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

    // Safely parse pagination params with bounds
    const parsedLimit = Math.min(Math.max(1, parseInt(limit as string) || 20), 100);
    const parsedOffset = Math.max(0, parseInt(offset as string) || 0);

    const [invoices, total] = await Promise.all([
      req.db.payment.findMany({
        where: { organizationId: req.user!.organizationId! },
        orderBy: { createdAt: 'desc' },
        take: parsedLimit,
        skip: parsedOffset,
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

    // Cancel in Stripe
    if (stripe && org.subscription.stripeSubscriptionId) {
      try {
        await stripe.subscriptions.cancel(org.subscription.stripeSubscriptionId);
        console.log(`✅ Cancelled Stripe subscription: ${org.subscription.stripeSubscriptionId}`);
      } catch (stripeError: any) {
        console.error('⚠️  Failed to cancel Stripe subscription:', stripeError.message);
        // Continue anyway to mark as cancelled in database
      }
    }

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
 * Note: This route should NOT have authentication middleware
 */
router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
  if (!stripe) {
    res.status(400).json({ error: 'Stripe not configured' });
    return;
  }

  try {
    const sig = req.headers['stripe-signature'] as string;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      console.warn('⚠️  STRIPE_WEBHOOK_SECRET not configured');
      res.json({ received: true, note: 'Webhook secret not configured' });
      return;
    }

    // Verify Stripe signature
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
      console.error('⚠️  Webhook signature verification failed:', err.message);
      res.status(400).json({ error: `Webhook Error: ${err.message}` });
      return;
    }

    console.log(`📨 Received Stripe webhook: ${event.type}`);

    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded':
        {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          console.log(`✅ Payment succeeded: ${paymentIntent.id}`);

          // Record payment in database
          const customerId = paymentIntent.customer as string;
          const subscription = await req.db.subscription.findFirst({
            where: { stripeCustomerId: customerId },
            include: { organization: true },
          });

          if (subscription && subscription.organization) {
            await req.db.payment.create({
              data: {
                organizationId: subscription.organization.id,
                subscriptionId: subscription.id,
                amount: paymentIntent.amount / 100, // Convert from cents
                currency: paymentIntent.currency.toUpperCase(),
                status: 'SUCCEEDED',
                method: 'CARD',
                stripePaymentIntentId: paymentIntent.id,
                description: `Payment for ${subscription.plan} plan`,
                paidAt: new Date(),
              },
            });
            console.log(`✅ Recorded payment for org: ${subscription.organization.name}`);
          }
        }
        break;

      case 'payment_intent.payment_failed':
        {
          const paymentIntent = event.data.object as Stripe.PaymentIntent;
          console.error(`❌ Payment failed: ${paymentIntent.id}`);

          const customerId = paymentIntent.customer as string;
          const subscription = await req.db.subscription.findFirst({
            where: { stripeCustomerId: customerId },
            include: { organization: true },
          });

          if (subscription && subscription.organization) {
            await req.db.payment.create({
              data: {
                organizationId: subscription.organization.id,
                subscriptionId: subscription.id,
                amount: paymentIntent.amount / 100,
                currency: paymentIntent.currency.toUpperCase(),
                status: 'FAILED',
                method: 'CARD',
                stripePaymentIntentId: paymentIntent.id,
                description: `Failed payment for ${subscription.plan} plan`,
                failureReason: paymentIntent.last_payment_error?.message,
              },
            });
          }
        }
        break;

      case 'customer.subscription.updated':
        {
          const subscription = event.data.object as Stripe.Subscription;
          console.log(`🔄 Subscription updated: ${subscription.id}`);

          const dbSubscription = await req.db.subscription.findFirst({
            where: { stripeSubscriptionId: subscription.id },
          });

          if (dbSubscription) {
            await req.db.subscription.update({
              where: { id: dbSubscription.id },
              data: {
                status: subscription.status === 'active' ? 'ACTIVE' : 'CANCELLED',
                currentPeriodStart: new Date(subscription.current_period_start * 1000),
                currentPeriodEnd: new Date(subscription.current_period_end * 1000),
              },
            });
            console.log(`✅ Updated subscription status: ${subscription.status}`);
          }
        }
        break;

      case 'customer.subscription.deleted':
        {
          const subscription = event.data.object as Stripe.Subscription;
          console.log(`🗑️  Subscription deleted: ${subscription.id}`);

          // Check if it's a number subscription first
          const numberSubscription = await req.db.numberSubscription.findFirst({
            where: { stripeSubscriptionId: subscription.id },
            include: { phoneNumber: true },
          });

          if (numberSubscription) {
            // Handle phone number subscription cancellation/failure
            await req.db.numberSubscription.update({
              where: { id: numberSubscription.id },
              data: {
                status: 'SUSPENDED',
                cancelledAt: new Date(),
              },
            });

            // Suspend the phone number
            await req.db.phoneNumber.update({
              where: { id: numberSubscription.phoneNumberId },
              data: { status: 'SUSPENDED' },
            });

            console.log(`⚠️  Phone number suspended due to subscription deletion: ${numberSubscription.phoneNumber?.phoneNumber}`);
          } else {
            // Handle organization subscription
            const dbSubscription = await req.db.subscription.findFirst({
              where: { stripeSubscriptionId: subscription.id },
            });

            if (dbSubscription) {
              await req.db.subscription.update({
                where: { id: dbSubscription.id },
                data: {
                  status: 'CANCELLED',
                  cancelledAt: new Date(),
                },
              });
            }
          }
        }
        break;

      case 'invoice.payment_failed':
        {
          const invoice = event.data.object as Stripe.Invoice;
          console.log(`❌ Invoice payment failed: ${invoice.id}`);

          // Check if this is for a number subscription
          const subId = invoice.subscription as string;
          if (subId) {
            const numberSub = await req.db.numberSubscription.findFirst({
              where: { stripeSubscriptionId: subId },
              include: { phoneNumber: true },
            });

            if (numberSub) {
              // Mark as PAST_DUE
              await req.db.numberSubscription.update({
                where: { id: numberSub.id },
                data: { status: 'PAST_DUE' },
              });
              console.log(`⚠️  Number subscription marked as PAST_DUE: ${numberSub.phoneNumber?.phoneNumber}`);
            }
          }
        }
        break;

      case 'invoice.payment_succeeded':
        {
          const invoice = event.data.object as Stripe.Invoice;
          console.log(`✅ Invoice payment succeeded: ${invoice.id}`);

          // Check if this is for a number subscription renewal
          const subId = invoice.subscription as string;
          if (subId) {
            const numberSub = await req.db.numberSubscription.findFirst({
              where: { stripeSubscriptionId: subId },
              include: { phoneNumber: true },
            });

            if (numberSub && numberSub.status === 'PAST_DUE') {
              // Reactivate the subscription
              await req.db.numberSubscription.update({
                where: { id: numberSub.id },
                data: {
                  status: 'ACTIVE',
                  currentPeriodStart: invoice.period_start ? new Date(invoice.period_start * 1000) : undefined,
                  currentPeriodEnd: invoice.period_end ? new Date(invoice.period_end * 1000) : undefined,
                },
              });

              // Reactivate the phone number
              if (numberSub.phoneNumber?.status === 'SUSPENDED') {
                await req.db.phoneNumber.update({
                  where: { id: numberSub.phoneNumberId },
                  data: { status: 'AVAILABLE' },
                });
              }
              console.log(`✅ Number subscription reactivated: ${numberSub.phoneNumber?.phoneNumber}`);
            }
          }
        }
        break;

      default:
        console.log(`ℹ️  Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('❌ Webhook error:', error);
    res.status(400).json({
      success: false,
      error: 'Webhook processing failed',
    });
  }
});

export default router;
