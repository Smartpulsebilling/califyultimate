/**
 * CalifyUltimate - Phone Numbers Routes
 * Purchase, assign, and manage phone numbers (Twilio integration)
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';
import { audit } from '../utils/audit';

const router = Router();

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
// PURCHASE PHONE NUMBER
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
