/**
 * CalifyUltimate - Campaign Routes
 * AI Dialer Campaign Management
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';
import { audit } from '../utils/audit';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(requireOrganization);

// ============================================
// CREATE CAMPAIGN
// ============================================

/**
 * POST /api/campaigns
 * Create new AI dialer campaign
 */
router.post('/', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      description,
      aiScript,
      aiVoiceId,
      startTime,
      endTime,
      timeZone = 'UTC',
      callStartHour = 9,
      callEndHour = 17,
      maxRetries = 2,
      retryDelayMinutes = 60,
      skipVoicemail = true,
      recordCalls = true,
      callsPerHour = 30,
      leadIds = [],
    } = req.body;

    if (!name || !aiScript) {
      res.status(400).json({
        success: false,
        error: 'Campaign name and AI script required',
      });
      return;
    }

    // Create campaign
    const campaign = await req.db.campaign.create({
      data: {
        name,
        description,
        aiScript,
        aiVoiceId,
        startTime: startTime ? new Date(startTime) : null,
        endTime: endTime ? new Date(endTime) : null,
        timeZone,
        callStartHour,
        callEndHour,
        maxRetries,
        retryDelayMinutes,
        skipVoicemail,
        recordCalls,
        callsPerHour,
        status: 'DRAFT',
        organizationId: req.user!.organizationId!,
        createdById: req.user!.id,
        totalLeads: leadIds.length,
      },
    });

    // Add leads to campaign
    if (leadIds.length > 0) {
      await req.db.campaignLead.createMany({
        data: leadIds.map((leadId: string) => ({
          campaignId: campaign.id,
          leadId,
          nextAttemptAt: startTime ? new Date(startTime) : new Date(),
        })),
      });
    }

    // Audit log
    await audit.campaignStarted(req.db, req, campaign.id);

    res.status(201).json({
      success: true,
      data: { campaign },
    });
  } catch (error) {
    console.error('Create campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create campaign',
    });
  }
});

// ============================================
// LIST CAMPAIGNS
// ============================================

/**
 * GET /api/campaigns
 * List all campaigns for organization
 */
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, limit = '50', offset = '0' } = req.query;

    // Safely parse pagination params with bounds
    const parsedLimit = Math.min(Math.max(1, parseInt(limit as string) || 50), 100);
    const parsedOffset = Math.max(0, parseInt(offset as string) || 0);

    const where: any = {
      organizationId: req.user!.organizationId!,
    };

    if (status) where.status = status;

    const [campaigns, total] = await Promise.all([
      req.db.campaign.findMany({
        where,
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
            },
          },
          _count: {
            select: {
              leads: true,
              callSessions: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: parsedLimit,
        skip: parsedOffset,
      }),
      req.db.campaign.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        campaigns,
        pagination: {
          total,
          limit: parsedLimit,
          offset: parsedOffset,
        },
      },
    });
  } catch (error) {
    console.error('List campaigns error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch campaigns',
    });
  }
});

// ============================================
// GET CAMPAIGN DETAILS
// ============================================

/**
 * GET /api/campaigns/:id
 * Get campaign details with stats
 */
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        leads: {
          include: {
            lead: true,
          },
          take: 100, // Limit for performance
        },
        _count: {
          select: {
            leads: true,
            callSessions: true,
          },
        },
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    res.json({
      success: true,
      data: { campaign },
    });
  } catch (error) {
    console.error('Get campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch campaign',
    });
  }
});

// ============================================
// UPDATE CAMPAIGN
// ============================================

/**
 * PUT /api/campaigns/:id
 * Update campaign settings
 */
router.put('/:id', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      aiScript,
      aiVoiceId,
      startTime,
      endTime,
      callStartHour,
      callEndHour,
      skipVoicemail,
      recordCalls,
      callsPerHour,
    } = req.body;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    // Don't allow editing running campaigns
    if (campaign.status === 'RUNNING') {
      res.status(400).json({
        success: false,
        error: 'Cannot edit running campaign. Pause it first.',
      });
      return;
    }

    const updated = await req.db.campaign.update({
      where: { id },
      data: {
        name: name !== undefined ? name : undefined,
        description: description !== undefined ? description : undefined,
        aiScript: aiScript !== undefined ? aiScript : undefined,
        aiVoiceId: aiVoiceId !== undefined ? aiVoiceId : undefined,
        startTime: startTime !== undefined ? new Date(startTime) : undefined,
        endTime: endTime !== undefined ? new Date(endTime) : undefined,
        callStartHour: callStartHour !== undefined ? callStartHour : undefined,
        callEndHour: callEndHour !== undefined ? callEndHour : undefined,
        skipVoicemail: skipVoicemail !== undefined ? skipVoicemail : undefined,
        recordCalls: recordCalls !== undefined ? recordCalls : undefined,
        callsPerHour: callsPerHour !== undefined ? callsPerHour : undefined,
      },
    });

    res.json({
      success: true,
      data: { campaign: updated },
    });
  } catch (error) {
    console.error('Update campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update campaign',
    });
  }
});

// ============================================
// ADD LEADS TO CAMPAIGN
// ============================================

/**
 * POST /api/campaigns/:id/leads
 * Add leads to campaign
 */
router.post('/:id/leads', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { leadIds } = req.body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      res.status(400).json({
        success: false,
        error: 'Lead IDs array required',
      });
      return;
    }

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    // Verify all leads exist and belong to organization
    const leads = await req.db.lead.findMany({
      where: {
        id: { in: leadIds },
        organizationId: req.user!.organizationId!,
      },
    });

    if (leads.length !== leadIds.length) {
      res.status(400).json({
        success: false,
        error: 'Some leads not found or do not belong to organization',
      });
      return;
    }

    // Add leads (skip if already exists)
    const campaignLeads = await Promise.all(
      leadIds.map((leadId: string) =>
        req.db.campaignLead.upsert({
          where: {
            campaignId_leadId: {
              campaignId: id,
              leadId,
            },
          },
          create: {
            campaignId: id,
            leadId,
            nextAttemptAt: campaign.startTime || new Date(),
          },
          update: {},
        })
      )
    );

    // Update total leads count
    await req.db.campaign.update({
      where: { id },
      data: {
        totalLeads: { increment: campaignLeads.length },
      },
    });

    res.json({
      success: true,
      data: {
        added: campaignLeads.length,
      },
    });
  } catch (error) {
    console.error('Add leads error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add leads',
    });
  }
});

// ============================================
// START CAMPAIGN
// ============================================

/**
 * POST /api/campaigns/:id/start
 * Start running campaign
 */
router.post('/:id/start', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
      include: {
        _count: { select: { leads: true } },
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    if (campaign._count.leads === 0) {
      res.status(400).json({
        success: false,
        error: 'Cannot start campaign with no leads',
      });
      return;
    }

    if (campaign.status === 'RUNNING') {
      res.status(400).json({
        success: false,
        error: 'Campaign is already running',
      });
      return;
    }

    const updated = await req.db.campaign.update({
      where: { id },
      data: {
        status: 'RUNNING',
        startTime: campaign.startTime || new Date(),
      },
    });

    // TODO: Start AI dialer job (using queue/worker)
    // This would:
    // 1. Get leads that need to be called (nextAttemptAt <= now)
    // 2. Respect callsPerHour pacing
    // 3. Make AI calls via Twilio + OpenAI/ElevenLabs
    // 4. Handle voicemail detection
    // 5. Update call results and schedule retries

    res.json({
      success: true,
      data: { campaign: updated },
      message: 'Campaign started. Implement AI dialer worker for execution.',
    });
  } catch (error) {
    console.error('Start campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start campaign',
    });
  }
});

// ============================================
// PAUSE CAMPAIGN
// ============================================

/**
 * POST /api/campaigns/:id/pause
 * Pause running campaign
 */
router.post('/:id/pause', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    if (campaign.status !== 'RUNNING') {
      res.status(400).json({
        success: false,
        error: 'Campaign is not running',
      });
      return;
    }

    const updated = await req.db.campaign.update({
      where: { id },
      data: { status: 'PAUSED' },
    });

    res.json({
      success: true,
      data: { campaign: updated },
    });
  } catch (error) {
    console.error('Pause campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to pause campaign',
    });
  }
});

// ============================================
// GET CAMPAIGN ANALYTICS
// ============================================

/**
 * GET /api/campaigns/:id/analytics
 * Get campaign performance metrics
 */
router.get('/:id/analytics', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    // Get call statistics
    const callStats = await req.db.callSession.groupBy({
      by: ['disposition'],
      where: {
        campaignId: id,
        type: 'AI',
      },
      _count: true,
    });

    // Get leads progress
    const leadsProgress = await req.db.campaignLead.groupBy({
      by: ['completed', 'successful'],
      where: { campaignId: id },
      _count: true,
    });

    const analytics = {
      totalLeads: campaign.totalLeads,
      completedCalls: campaign.completedCalls,
      successfulCalls: campaign.successfulCalls,
      failedCalls: campaign.failedCalls,
      voicemails: campaign.voicemails,
      successRate: campaign.completedCalls > 0
        ? ((campaign.successfulCalls / campaign.completedCalls) * 100).toFixed(2)
        : '0.00',
      callsByDisposition: callStats,
      leadsProgress,
    };

    res.json({
      success: true,
      data: { analytics },
    });
  } catch (error) {
    console.error('Campaign analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics',
    });
  }
});

// ============================================
// DELETE CAMPAIGN
// ============================================

/**
 * DELETE /api/campaigns/:id
 * Delete a campaign
 */
router.delete('/:id', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const campaign = await req.db.campaign.findFirst({
      where: {
        id,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!campaign) {
      res.status(404).json({
        success: false,
        error: 'Campaign not found',
      });
      return;
    }

    if (campaign.status === 'RUNNING') {
      res.status(400).json({
        success: false,
        error: 'Cannot delete running campaign. Pause it first.',
      });
      return;
    }

    await req.db.campaign.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Campaign deleted successfully',
    });
  } catch (error) {
    console.error('Delete campaign error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete campaign',
    });
  }
});

export default router;
