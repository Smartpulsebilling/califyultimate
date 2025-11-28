/**
 * CalifyUltimate - Call Sessions Routes
 * Manual and AI-powered calling functionality
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { audit } from '../utils/audit';
import { twilioService } from '../services/twilioService';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(requireOrganization);

// ============================================
// START MANUAL CALL
// ============================================

/**
 * POST /api/sessions/manual
 * Initiate a manual call
 */
router.post('/manual', async (req: Request, res: Response): Promise<void> => {
  try {
    const { toNumber, fromNumberId, leadId, notes } = req.body;

    console.log('🔵 [API] Manual call request received');
    console.log('🔵 [API] Request body:', JSON.stringify(req.body, null, 2));
    console.log('🔵 [API] User:', req.user?.email);
    console.log('🔵 [API] Organization ID:', req.user?.organizationId);

    if (!toNumber) {
      console.error('❌ [API] Phone number missing in request');
      res.status(400).json({
        success: false,
        error: 'Phone number required',
      });
      return;
    }

    // Get phone number if provided
    let phoneNumber = null;
    let fromPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    console.log('🔵 [API] From Number ID:', fromNumberId);
    console.log('🔵 [API] Default FROM number:', fromPhoneNumber);

    if (fromNumberId) {
      phoneNumber = await req.db.phoneNumber.findFirst({
        where: {
          id: fromNumberId,
          organizationId: req.user!.organizationId!,
        },
        include: {
          numberSubscription: true,
        },
      });

      if (phoneNumber) {
        // Check if phone number is suspended due to payment failure
        if (phoneNumber.status === 'SUSPENDED') {
          console.error('❌ [API] Phone number is suspended:', phoneNumber.phoneNumber);
          res.status(403).json({
            success: false,
            error: 'Phone number suspended - payment required. Please update your payment method.',
          });
          return;
        }

        // Also check subscription status if exists
        if (phoneNumber.numberSubscription?.status === 'SUSPENDED' ||
            phoneNumber.numberSubscription?.status === 'CANCELLED') {
          console.error('❌ [API] Phone number subscription is not active:', phoneNumber.phoneNumber);
          res.status(403).json({
            success: false,
            error: 'Phone number subscription inactive. Please reactivate your subscription.',
          });
          return;
        }

        fromPhoneNumber = phoneNumber.phoneNumber;
        console.log('🔵 [API] Using organization phone number:', fromPhoneNumber);
      } else {
        console.log('⚠️  [API] No phone number found for ID:', fromNumberId);
      }
    }

    // Create call session
    const session = await req.db.callSession.create({
      data: {
        type: 'MANUAL',
        direction: 'OUTBOUND',
        status: 'INITIATED',
        fromNumber: fromPhoneNumber || 'Unknown',
        toNumber,
        organizationId: req.user!.organizationId!,
        userId: req.user!.id,
        phoneNumberId: fromNumberId || null,
        leadId: leadId || null,
        notes: notes || null,
      },
      include: {
        phoneNumber: true,
        lead: true,
      },
    });

    // Audit log
    await audit.callStarted(req.db, req, session.id);

    // Make the actual Twilio call
    let twilioCall = null;
    if (twilioService.isConfigured()) {
      try {
        twilioCall = await twilioService.makeCall({
          to: toNumber,
          from: fromPhoneNumber,
          url: `${process.env.TWILIO_WEBHOOK_URL}/call`,
          statusCallback: `${process.env.TWILIO_WEBHOOK_URL}/status`,
          statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
          machineDetection: undefined, // Disable machine detection for manual calls to prevent audio delays
        });

        // Update session with Twilio call SID
        if (twilioCall) {
          await req.db.callSession.update({
            where: { id: session.id },
            data: {
              status: 'RINGING',
              startedAt: new Date(),
              twilioCallSid: twilioCall.callSid,
            },
          });
        }
      } catch (twilioError: any) {
        console.error('Twilio call failed:', twilioError);

        // Update session as failed
        await req.db.callSession.update({
          where: { id: session.id },
          data: {
            status: 'FAILED',
            disposition: 'FAILED',
            notes: `Twilio error: ${twilioError.message}`,
          },
        });

        res.status(500).json({
          success: false,
          error: `Failed to make call: ${twilioError.message}`,
        });
        return;
      }
    }

    res.status(201).json({
      success: true,
      data: {
        session: {
          id: session.id,
          type: session.type,
          status: twilioCall ? 'RINGING' : session.status,
          fromNumber: session.fromNumber,
          toNumber: session.toNumber,
          createdAt: session.createdAt,
          twilioCallSid: twilioCall?.callSid,
        },
        message: twilioCall ? 'Call initiated successfully!' : 'Call session created (Twilio not configured)',
      },
    });
  } catch (error) {
    console.error('Manual call error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initiate call',
    });
  }
});

// ============================================
// START AI CALL
// ============================================

/**
 * POST /api/sessions/ai
 * Initiate an AI-powered call
 */
router.post('/ai', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      toNumber,
      fromNumberId,
      leadId,
      campaignId,
      aiScript,
      skipVoicemail = true,
    } = req.body;

    if (!toNumber || !aiScript) {
      res.status(400).json({
        success: false,
        error: 'Phone number and AI script required',
      });
      return;
    }

    // Get phone number if provided
    let phoneNumber = null;
    let fromPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    if (fromNumberId) {
      phoneNumber = await req.db.phoneNumber.findFirst({
        where: {
          id: fromNumberId,
          organizationId: req.user!.organizationId!,
        },
        include: {
          numberSubscription: true,
        },
      });

      if (phoneNumber) {
        // Check if phone number is suspended due to payment failure
        if (phoneNumber.status === 'SUSPENDED') {
          res.status(403).json({
            success: false,
            error: 'Phone number suspended - payment required. Please update your payment method.',
          });
          return;
        }

        // Also check subscription status if exists
        if (phoneNumber.numberSubscription?.status === 'SUSPENDED' ||
            phoneNumber.numberSubscription?.status === 'CANCELLED') {
          res.status(403).json({
            success: false,
            error: 'Phone number subscription inactive. Please reactivate your subscription.',
          });
          return;
        }

        fromPhoneNumber = phoneNumber.phoneNumber;
      }
    }

    // Check subscription limits for AI calls
    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: { subscription: true },
    });

    if (org?.subscription) {
      if (org.subscription.usedAICalls >= org.subscription.maxAICalls) {
        res.status(403).json({
          success: false,
          error: 'AI call limit reached for current billing period',
        });
        return;
      }
    }

    // Create AI call session
    const session = await req.db.callSession.create({
      data: {
        type: 'AI',
        direction: 'OUTBOUND',
        status: 'INITIATED',
        fromNumber: fromPhoneNumber || 'Unknown',
        toNumber,
        organizationId: req.user!.organizationId!,
        userId: req.user!.id,
        phoneNumberId: fromNumberId || null,
        leadId: leadId || null,
        campaignId: campaignId || null,
        aiScriptUsed: aiScript,
      },
      include: {
        phoneNumber: true,
        lead: true,
        campaign: true,
      },
    });

    // Update AI call usage
    if (org?.subscription) {
      await req.db.subscription.update({
        where: { id: org.subscription.id },
        data: {
          usedAICalls: { increment: 1 },
        },
      });
    }

    // Audit log
    await audit.callStarted(req.db, req, session.id);

    // Make the actual Twilio call with AI script
    let twilioCall = null;
    if (twilioService.isConfigured()) {
      try {
        // Note: TwiML will be generated by webhook endpoint when call connects
        twilioCall = await twilioService.makeCall({
          to: toNumber,
          from: fromPhoneNumber,
          url: `${process.env.TWILIO_WEBHOOK_URL}/ai-call`,
          statusCallback: `${process.env.TWILIO_WEBHOOK_URL}/status`,
          statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
          record: true,
          machineDetection: skipVoicemail ? 'DetectMessageEnd' : undefined,
        });

        // Update session with Twilio call SID
        if (twilioCall) {
          await req.db.callSession.update({
            where: { id: session.id },
            data: {
              status: 'RINGING',
              startedAt: new Date(),
              twilioCallSid: twilioCall.callSid,
            },
          });
        }
      } catch (twilioError: any) {
        console.error('Twilio AI call failed:', twilioError);

        // Update session as failed
        await req.db.callSession.update({
          where: { id: session.id },
          data: {
            status: 'FAILED',
            disposition: 'FAILED',
            notes: `Twilio error: ${twilioError.message}`,
          },
        });

        res.status(500).json({
          success: false,
          error: `Failed to make AI call: ${twilioError.message}`,
        });
        return;
      }
    }

    res.status(201).json({
      success: true,
      data: {
        session: {
          id: session.id,
          type: session.type,
          status: twilioCall ? 'RINGING' : session.status,
          fromNumber: session.fromNumber,
          toNumber: session.toNumber,
          aiScript: session.aiScriptUsed,
          createdAt: session.createdAt,
          twilioCallSid: twilioCall?.callSid,
        },
        message: twilioCall ? 'AI call initiated successfully!' : 'AI call session created (Twilio not configured)',
      },
    });
  } catch (error) {
    console.error('AI call error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to initiate AI call',
    });
  }
});

// ============================================
// LIST CALL SESSIONS
// ============================================

/**
 * GET /api/sessions
 * Get all call sessions for organization
 */
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      type,
      status,
      limit = '50',
      offset = '0',
      startDate,
      endDate,
    } = req.query;

    const where: any = {
      organizationId: req.user!.organizationId!,
    };

    if (type) where.type = type;
    if (status) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [sessions, total] = await Promise.all([
      req.db.callSession.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          phoneNumber: true,
          lead: true,
          campaign: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
      }),
      req.db.callSession.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        sessions,
        pagination: {
          total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
        },
      },
    });
  } catch (error) {
    console.error('List sessions error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch sessions',
    });
  }
});

// ============================================
// GET SESSION DETAILS
// ============================================

/**
 * GET /api/sessions/:id
 * Get detailed information about a call session
 */
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await req.db.callSession.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        phoneNumber: true,
        lead: true,
        campaign: true,
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found',
      });
      return;
    }

    res.json({
      success: true,
      data: { session },
    });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch session',
    });
  }
});

// ============================================
// UPDATE SESSION
// ============================================

/**
 * PUT /api/sessions/:id
 * Update call session (notes, disposition, etc.)
 */
router.put('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { notes, disposition, tags } = req.body;

    const session = await req.db.callSession.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found',
      });
      return;
    }

    const updated = await req.db.callSession.update({
      where: { id },
      data: {
        notes: notes !== undefined ? notes : session.notes,
        disposition: disposition !== undefined ? disposition : session.disposition,
        tags: tags !== undefined ? tags : session.tags,
      },
    });

    res.json({
      success: true,
      data: { session: updated },
    });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update session',
    });
  }
});

// ============================================
// END CALL SESSION
// ============================================

/**
 * POST /api/sessions/:id/end
 * End an active call session
 */
router.post('/:id/end', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { disposition } = req.body;

    const session = await req.db.callSession.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found',
      });
      return;
    }

    const now = new Date();
    const duration = session.startedAt
      ? Math.floor((now.getTime() - session.startedAt.getTime()) / 1000)
      : 0;

    const updated = await req.db.callSession.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        disposition: disposition || session.disposition,
        endedAt: now,
        duration,
      },
    });

    // Update call minutes in subscription
    if (duration > 0) {
      const org = await req.db.organization.findUnique({
        where: { id: req.user!.organizationId! },
        include: { subscription: true },
      });

      if (org?.subscription) {
        await req.db.subscription.update({
          where: { id: org.subscription.id },
          data: {
            usedCallMinutes: { increment: Math.ceil(duration / 60) },
          },
        });
      }
    }

    // Audit log
    await audit.callEnded(req.db, req, session.id, duration);

    res.json({
      success: true,
      data: { session: updated },
    });
  } catch (error) {
    console.error('End session error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to end session',
    });
  }
});

// ============================================
// DELETE SESSION
// ============================================

/**
 * DELETE /api/sessions/:id
 * Delete a call session
 */
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const session = await req.db.callSession.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!session) {
      res.status(404).json({
        success: false,
        error: 'Session not found',
      });
      return;
    }

    await req.db.callSession.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Session deleted successfully',
    });
  } catch (error) {
    console.error('Delete session error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete session',
    });
  }
});

// ============================================
// GET SESSION ANALYTICS
// ============================================

/**
 * GET /api/sessions/analytics/summary
 * Get call analytics summary
 */
router.get('/analytics/summary', async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {
      organizationId: req.user!.organizationId!,
    };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [
      totalCalls,
      manualCalls,
      aiCalls,
      completedCalls,
      totalDuration,
    ] = await Promise.all([
      req.db.callSession.count({ where }),
      req.db.callSession.count({ where: { ...where, type: 'MANUAL' } }),
      req.db.callSession.count({ where: { ...where, type: 'AI' } }),
      req.db.callSession.count({ where: { ...where, status: 'COMPLETED' } }),
      req.db.callSession.aggregate({
        where,
        _sum: { duration: true },
      }),
    ]);

    const avgDuration = completedCalls > 0
      ? Math.round((totalDuration._sum.duration || 0) / completedCalls)
      : 0;

    res.json({
      success: true,
      data: {
        totalCalls,
        manualCalls,
        aiCalls,
        completedCalls,
        totalDuration: totalDuration._sum.duration || 0,
        avgDuration,
      },
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics',
    });
  }
});

export default router;
