/**
 * CalifyUltimate - Phone Numbers Routes
 * Purchase, assign, and manage phone numbers (Twilio integration)
 * Includes Marketplace for browsing/purchasing with Stripe subscriptions
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';
import { audit } from '../utils/audit';
import Stripe from 'stripe';

const router = Router();

// Initialize Stripe - only if we have a real key (not a placeholder)
const stripeKey = process.env.STRIPE_SECRET_KEY;
const isValidStripeKey = stripeKey && stripeKey.startsWith('sk_') && !stripeKey.includes('your_');
const stripe = isValidStripeKey
  ? new Stripe(stripeKey, { apiVersion: '2022-11-15' as const })
  : null;

if (!stripe) {
  console.warn('⚠️  Stripe not configured or invalid key - phone numbers can be purchased without payment');
}

// Number pricing by type
const NUMBER_PRICING: Record<string, { monthly: number; stripePriceEnv: string }> = {
  LOCAL: { monthly: 2.00, stripePriceEnv: 'STRIPE_NUMBER_LOCAL_PRICE_ID' },
  TOLL_FREE: { monthly: 5.00, stripePriceEnv: 'STRIPE_NUMBER_TOLLFREE_PRICE_ID' },
  MOBILE: { monthly: 3.00, stripePriceEnv: 'STRIPE_NUMBER_MOBILE_PRICE_ID' },
};

// All routes require authentication
router.use(authenticate);
router.use(requireOrganization);

// ============================================
// LIST ORGANIZATION PHONE NUMBERS
// ============================================

/**
 * GET /api/numbers
 * List all phone numbers for organization
 */
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const numbers = await req.db.phoneNumber.findMany({
      where: { organizationId: req.user!.organizationId! },
      include: {
        assignedToUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
    });

    res.json({
      success: true,
      data: { numbers },
    });
  } catch (error) {
    console.error('List numbers error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch phone numbers',
    });
  }
});

// ============================================
// SEARCH AVAILABLE NUMBERS
// ============================================

/**
 * GET /api/numbers/search
 * Search available phone numbers from Twilio
 */
router.get('/search', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { areaCode, country = 'US', type = 'local' } = req.query;

    // Import twilioService
    const { twilioService } = await import('../services/twilioService');

    console.log(`🔍 Searching for ${type} numbers in ${country}, area code: ${areaCode || 'any'}`);

    const availableNumbers = await twilioService.getAvailableNumbers(
      country as string,
      areaCode as string | undefined
    );

    // Handle null/undefined response from Twilio
    if (!availableNumbers || !Array.isArray(availableNumbers)) {
      res.json({
        success: true,
        data: { numbers: [] },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        numbers: availableNumbers.map((num: any) => ({
          phoneNumber: num.phoneNumber,
          friendlyName: num.friendlyName || num.phoneNumber,
          locality: num.locality,
          region: num.region,
          capabilities: num.capabilities,
        })),
      },
    });
  } catch (error: any) {
    console.error('Search numbers error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to search numbers',
    });
  }
});

// ============================================
// MARKETPLACE - BROWSE AVAILABLE NUMBERS
// ============================================

/**
 * GET /api/numbers/marketplace
 * Browse available phone numbers from Twilio with pricing
 */
router.get('/marketplace', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      country = 'US',
      areaCode,
      type = 'local',
      contains,
      limit = '20'
    } = req.query;

    const { twilioService } = await import('../services/twilioService');

    console.log(`🔍 Marketplace search: ${type} numbers in ${country}, area: ${areaCode || 'any'}`);

    const availableNumbers = await twilioService.getAvailableNumbers(
      country as string,
      areaCode as string | undefined
    );

    // Handle null/undefined response from Twilio
    if (!availableNumbers || !Array.isArray(availableNumbers)) {
      res.json({
        success: true,
        data: {
          numbers: [],
          pricing: {
            LOCAL: NUMBER_PRICING.LOCAL.monthly,
            TOLL_FREE: NUMBER_PRICING.TOLL_FREE.monthly,
            MOBILE: NUMBER_PRICING.MOBILE.monthly,
          },
        },
      });
      return;
    }

    // Filter by contains pattern if specified
    let filteredNumbers = availableNumbers;
    if (contains) {
      const pattern = (contains as string).toLowerCase();
      filteredNumbers = availableNumbers.filter((num: any) =>
        num.phoneNumber.toLowerCase().includes(pattern)
      );
    }

    // Limit results
    filteredNumbers = filteredNumbers.slice(0, parseInt(limit as string));

    // Map number type for pricing
    const numberType = (type as string).toUpperCase().replace('-', '_');
    const pricing = NUMBER_PRICING[numberType] || NUMBER_PRICING.LOCAL;

    res.json({
      success: true,
      data: {
        numbers: filteredNumbers.map((num: any) => ({
          phoneNumber: num.phoneNumber,
          friendlyName: num.friendlyName || num.phoneNumber,
          locality: num.locality,
          region: num.region,
          country: country,
          type: numberType,
          capabilities: {
            voice: num.capabilities?.voice ?? true,
            sms: num.capabilities?.sms ?? true,
            mms: num.capabilities?.mms ?? false,
          },
          pricing: {
            monthly: pricing.monthly,
            currency: 'USD',
          },
        })),
        pricing: {
          LOCAL: NUMBER_PRICING.LOCAL.monthly,
          TOLL_FREE: NUMBER_PRICING.TOLL_FREE.monthly,
          MOBILE: NUMBER_PRICING.MOBILE.monthly,
        },
      },
    });
  } catch (error: any) {
    console.error('❌ Marketplace search error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to search marketplace',
    });
  }
});

// ============================================
// PURCHASE WITH SUBSCRIPTION
// ============================================

/**
 * POST /api/numbers/purchase-with-subscription
 * Purchase a number and create monthly subscription
 */
router.post('/purchase-with-subscription', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { phoneNumber, type = 'LOCAL', paymentMethodId } = req.body;

    if (!phoneNumber) {
      res.status(400).json({
        success: false,
        error: 'Phone number is required',
      });
      return;
    }

    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: {
        subscription: true,
        _count: { select: { phoneNumbers: true } },
      },
    });

    if (!org) {
      res.status(404).json({
        success: false,
        error: 'Organization not found',
      });
      return;
    }

    // Check subscription limits
    if (org.subscription && org._count.phoneNumbers >= org.subscription.maxPhoneNumbers) {
      res.status(403).json({
        success: false,
        error: 'Phone number limit reached for current plan. Please upgrade.',
      });
      return;
    }

    // Get pricing for this number type
    const pricing = NUMBER_PRICING[type] || NUMBER_PRICING.LOCAL;
    const stripePriceId = process.env[pricing.stripePriceEnv];

    // Get or create Stripe customer
    let stripeCustomerId = org.subscription?.stripeCustomerId;

    if (stripe) {
      if (!stripeCustomerId) {
        // Create Stripe customer
        const customer = await stripe.customers.create({
          email: org.contactEmail || req.user!.email,
          name: org.name,
          metadata: { organizationId: org.id },
        });
        stripeCustomerId = customer.id;
        console.log(`✅ Created Stripe customer: ${stripeCustomerId}`);

        // Update subscription with customer ID
        if (org.subscription) {
          await req.db.subscription.update({
            where: { id: org.subscription.id },
            data: { stripeCustomerId },
          });
        }
      }

      // Attach payment method if provided
      if (paymentMethodId) {
        await stripe.paymentMethods.attach(paymentMethodId, {
          customer: stripeCustomerId,
        });
        await stripe.customers.update(stripeCustomerId, {
          invoice_settings: { default_payment_method: paymentMethodId },
        });
        console.log(`✅ Attached payment method to customer`);
      }
    }

    // Purchase number from Twilio
    const { twilioService } = await import('../services/twilioService');
    console.log(`📞 Purchasing phone number: ${phoneNumber}`);

    const purchasedNumber = await twilioService.purchaseNumber(phoneNumber);
    console.log(`✅ Number purchased from Twilio: ${purchasedNumber.sid}`);

    // Create Stripe subscription for this number
    let stripeSubscriptionId: string | undefined;
    let stripeCurrentPeriodStart: Date | undefined;
    let stripeCurrentPeriodEnd: Date | undefined;

    if (stripe && stripeCustomerId && stripePriceId) {
      try {
        const subscription = await stripe.subscriptions.create({
          customer: stripeCustomerId,
          items: [{ price: stripePriceId }],
          metadata: {
            organizationId: org.id,
            phoneNumber: phoneNumber,
            type: 'phone_number',
          },
        });
        stripeSubscriptionId = subscription.id;
        stripeCurrentPeriodStart = new Date(subscription.current_period_start * 1000);
        stripeCurrentPeriodEnd = new Date(subscription.current_period_end * 1000);
        console.log(`✅ Created Stripe subscription for number: ${stripeSubscriptionId}`);
      } catch (stripeError: any) {
        // Rollback: Release the number from Twilio
        console.error('❌ Stripe subscription failed, rolling back Twilio purchase');
        await twilioService.releaseNumber(purchasedNumber.sid);
        throw new Error(`Payment failed: ${stripeError.message}`);
      }
    } else if (!stripe) {
      console.warn('⚠️  Stripe not configured - number purchased without subscription');
    } else if (!stripePriceId) {
      console.warn(`⚠️  No Stripe price ID for ${type} numbers - subscription not created`);
    }

    // Save phone number to database
    const number = await req.db.phoneNumber.create({
      data: {
        phoneNumber,
        friendlyName: phoneNumber,
        type,
        status: 'AVAILABLE',
        organizationId: org.id,
        twilioSid: purchasedNumber.sid,
        voiceEnabled: purchasedNumber.capabilities?.voice || true,
        smsEnabled: purchasedNumber.capabilities?.sms || true,
        mmsEnabled: purchasedNumber.capabilities?.mms || false,
        monthlyPrice: pricing.monthly,
      },
    });

    // Create NumberSubscription record
    const numberSubscription = await req.db.numberSubscription.create({
      data: {
        phoneNumberId: number.id,
        organizationId: org.id,
        stripeSubscriptionId: stripeSubscriptionId || null,
        stripePriceId: stripePriceId || null,
        status: 'ACTIVE',
        monthlyAmount: pricing.monthly,
        currency: 'USD',
        currentPeriodStart: stripeCurrentPeriodStart || new Date(),
        currentPeriodEnd: stripeCurrentPeriodEnd || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    // Audit log
    await audit.numberPurchased(req.db, req, number.id);

    res.status(201).json({
      success: true,
      data: {
        number,
        subscription: numberSubscription,
      },
      message: 'Phone number purchased and subscription activated',
    });
  } catch (error: any) {
    console.error('❌ Purchase with subscription error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to purchase number',
    });
  }
});

// ============================================
// CANCEL NUMBER SUBSCRIPTION
// ============================================

/**
 * POST /api/numbers/:id/cancel-subscription
 * Cancel subscription for a phone number
 */
router.post('/:id/cancel-subscription', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { releaseImmediately = false } = req.body;

    // Find number with subscription
    const number = await req.db.phoneNumber.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
      include: {
        numberSubscription: true,
      },
    });

    if (!number) {
      res.status(404).json({
        success: false,
        error: 'Phone number not found',
      });
      return;
    }

    if (!number.numberSubscription) {
      res.status(400).json({
        success: false,
        error: 'No subscription found for this number',
      });
      return;
    }

    // Cancel Stripe subscription
    if (stripe && number.numberSubscription.stripeSubscriptionId) {
      try {
        await stripe.subscriptions.cancel(number.numberSubscription.stripeSubscriptionId);
        console.log(`✅ Cancelled Stripe subscription: ${number.numberSubscription.stripeSubscriptionId}`);
      } catch (stripeError: any) {
        console.error('⚠️  Failed to cancel Stripe subscription:', stripeError.message);
      }
    }

    // Update NumberSubscription status
    await req.db.numberSubscription.update({
      where: { id: number.numberSubscription.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    // Optionally release number immediately
    if (releaseImmediately && number.twilioSid) {
      try {
        const { twilioService } = await import('../services/twilioService');
        await twilioService.releaseNumber(number.twilioSid);
        console.log(`✅ Released number from Twilio: ${number.phoneNumber}`);

        await req.db.phoneNumber.update({
          where: { id },
          data: {
            status: 'RELEASED',
            releasedAt: new Date(),
          },
        });
      } catch (twilioError: any) {
        console.error('⚠️  Failed to release from Twilio:', twilioError.message);
      }
    } else {
      // Mark as suspended (will be released at period end)
      await req.db.phoneNumber.update({
        where: { id },
        data: {
          status: 'SUSPENDED',
        },
      });
    }

    res.json({
      success: true,
      message: releaseImmediately
        ? 'Number subscription cancelled and number released'
        : 'Number subscription cancelled. Number will be released at end of billing period.',
    });
  } catch (error) {
    console.error('❌ Cancel subscription error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to cancel subscription',
    });
  }
});

// ============================================
// GET MY NUMBER SUBSCRIPTIONS
// ============================================

/**
 * GET /api/numbers/my-subscriptions
 * Get all number subscriptions for the organization
 */
router.get('/my-subscriptions', async (req: Request, res: Response): Promise<void> => {
  try {
    const subscriptions = await req.db.numberSubscription.findMany({
      where: { organizationId: req.user!.organizationId! },
      include: {
        phoneNumber: {
          include: {
            assignedToUser: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: { subscriptions },
    });
  } catch (error) {
    console.error('Get subscriptions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch subscriptions',
    });
  }
});

// ============================================
// PURCHASE PHONE NUMBER (Legacy - without subscription)
// ============================================

/**
 * POST /api/numbers/purchase
 * Purchase a phone number from Twilio (admin only)
 */
router.post('/purchase', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { phoneNumber, friendlyName, type = 'LOCAL' } = req.body;

    if (!phoneNumber) {
      res.status(400).json({
        success: false,
        error: 'Phone number required',
      });
      return;
    }

    // Check subscription limits
    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: {
        subscription: true,
        _count: { select: { phoneNumbers: true } },
      },
    });

    if (org?.subscription) {
      if (org._count.phoneNumbers >= org.subscription.maxPhoneNumbers) {
        res.status(403).json({
          success: false,
          error: 'Phone number limit reached for current plan',
        });
        return;
      }
    }

    // Purchase number from Twilio
    const { twilioService } = await import('../services/twilioService');

    console.log(`📞 Purchasing phone number: ${phoneNumber}`);

    const purchasedNumber = await twilioService.purchaseNumber(phoneNumber);

    console.log(`✅ Number purchased from Twilio: ${purchasedNumber.sid}`);

    // Save to database
    const number = await req.db.phoneNumber.create({
      data: {
        phoneNumber,
        friendlyName: friendlyName || phoneNumber,
        type,
        status: 'AVAILABLE',
        organizationId: req.user!.organizationId!,
        twilioSid: purchasedNumber.sid,
        voiceEnabled: purchasedNumber.capabilities?.voice || true,
        smsEnabled: purchasedNumber.capabilities?.sms || true,
        mmsEnabled: purchasedNumber.capabilities?.mms || false,
        monthlyPrice: 1.00, // You can get this from Twilio pricing API
      },
    });

    // Audit log
    await audit.numberPurchased(req.db, req, number.id);

    res.status(201).json({
      success: true,
      data: { number },
      message: 'Integrate Twilio to purchase real numbers',
    });
  } catch (error) {
    console.error('Purchase number error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to purchase number',
    });
  }
});

// ============================================
// ASSIGN PHONE NUMBER TO USER
// ============================================

/**
 * POST /api/numbers/:id/assign
 * Assign a phone number to a user (admin only)
 */
router.post('/:id/assign', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { userId } = req.body;

    // Verify number belongs to organization
    const number = await req.db.phoneNumber.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!number) {
      res.status(404).json({
        success: false,
        error: 'Phone number not found',
      });
      return;
    }

    // Verify user belongs to organization
    if (userId) {
      const user = await req.db.user.findFirst({
        where: {
          id: userId,
          organizationId: req.user!.organizationId!,
        },
      });

      if (!user) {
        res.status(404).json({
          success: false,
          error: 'User not found',
        });
        return;
      }
    }

    // Update assignment
    const updated = await req.db.phoneNumber.update({
      where: { id },
      data: {
        assignedToUserId: userId || null,
        status: userId ? 'ASSIGNED' : 'AVAILABLE',
      },
      include: {
        assignedToUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: { number: updated },
    });
  } catch (error) {
    console.error('Assign number error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to assign number',
    });
  }
});

// ============================================
// RELEASE PHONE NUMBER
// ============================================

/**
 * DELETE /api/numbers/:id
 * Release a phone number (admin only)
 */
router.delete('/:id', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const number = await req.db.phoneNumber.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!number) {
      res.status(404).json({
        success: false,
        error: 'Phone number not found',
      });
      return;
    }

    // Release from Twilio if it has a SID
    if (number.twilioSid) {
      try {
        const { twilioService } = await import('../services/twilioService');
        await twilioService.releaseNumber(number.twilioSid);
        console.log(`✅ Released number from Twilio: ${number.phoneNumber}`);
      } catch (twilioError: any) {
        console.error('⚠️  Failed to release from Twilio:', twilioError.message);
        // Continue anyway to mark as released in database
      }
    }

    // Mark as released in database
    await req.db.phoneNumber.update({
      where: { id },
      data: {
        status: 'RELEASED',
        releasedAt: new Date(),
      },
    });

    res.json({
      success: true,
      message: 'Phone number released successfully',
    });
  } catch (error) {
    console.error('Release number error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to release number',
    });
  }
});

// ============================================
// GET NUMBER DETAILS
// ============================================

/**
 * GET /api/numbers/:id
 * Get phone number details with usage stats
 */
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const number = await req.db.phoneNumber.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
      include: {
        assignedToUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        _count: {
          select: {
            callSessions: true,
            messages: true,
            voicemails: true,
          },
        },
      },
    });

    if (!number) {
      res.status(404).json({
        success: false,
        error: 'Phone number not found',
      });
      return;
    }

    res.json({
      success: true,
      data: { number },
    });
  } catch (error) {
    console.error('Get number error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch number',
    });
  }
});

export default router;
