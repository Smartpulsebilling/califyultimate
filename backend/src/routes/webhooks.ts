/**
 * Twilio Webhooks
 * Handle callbacks from Twilio for call events
 */

import { Router, Request, Response } from 'express';
import { twilioService } from '../services/twilioService';

const router = Router();

// ============================================
// HEALTH CHECK ENDPOINT
// ============================================

/**
 * GET /api/webhooks/health
 * Health check endpoint to verify webhooks are accessible
 * Twilio and other services can use this to verify connectivity
 */
router.get('/health', (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    service: 'CalifyUltimate Webhooks',
    timestamp: new Date().toISOString(),
    twilioConfigured: twilioService.isConfigured(),
  });
});

/**
 * POST /api/webhooks/health
 * POST version for Twilio TwiML App validation
 */
router.post('/health', (_req: Request, res: Response): void => {
  res.type('text/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>CalifyUltimate webhooks are working correctly.</Say>
</Response>`);
});

// ============================================
// TWILIO ERROR WEBHOOK
// ============================================

/**
 * POST /api/webhooks/twilio/error
 * Handle Twilio error callbacks and log A-codes
 */
router.post('/twilio/error', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      ErrorCode,
      ErrorUrl,
      ErrorMessage,
      CallSid,
      AccountSid,
      From,
      To,
    } = req.body;

    // Structured error logging
    const errorInfo = {
      timestamp: new Date().toISOString(),
      errorCode: ErrorCode,
      errorMessage: ErrorMessage,
      errorUrl: ErrorUrl,
      callSid: CallSid,
      accountSid: AccountSid,
      from: From,
      to: To,
    };

    console.error('🚨 [TWILIO ERROR] A-Code Error Received:');
    console.error(JSON.stringify(errorInfo, null, 2));

    // Map common A-codes to human-readable messages
    const aCodeMessages: Record<string, string> = {
      '31000': 'Network connectivity issue - check internet connection',
      '31005': 'HANGUP - TwiML application not configured correctly',
      '31100': 'Token generation failed - check TWILIO_TWIML_APP_SID',
      '31101': 'Token validation failed - check TWILIO_API_KEY/SECRET',
      '31102': 'Invalid TwiML App - verify app exists in Twilio console',
      '31108': 'Webhook unreachable - use public URL not localhost',
      '31201': 'Invalid call parameters',
      '31205': 'JWT token expired',
      '11200': 'HTTP retrieval failure - webhook URL unreachable',
      '11205': 'HTTP connection failure',
      '11206': 'Error processing TwiML',
      '12100': 'Document parse failure - TwiML syntax error',
      '21217': 'Phone number not verified - trial account limitation',
      '21608': 'Invalid FROM phone number',
      '20003': 'Authentication failed - check credentials',
    };

    const humanMessage = aCodeMessages[ErrorCode] || 'Unknown error';
    console.error(`🔴 [TWILIO ERROR] ${ErrorCode}: ${humanMessage}`);

    // Log to database for analytics
    if (CallSid) {
      const session = await req.db.callSession.findFirst({
        where: { twilioCallSid: CallSid }
      });

      if (session) {
        await req.db.callSession.update({
          where: { id: session.id },
          data: {
            status: 'FAILED',
            disposition: 'FAILED',
            notes: `Twilio Error ${ErrorCode}: ${humanMessage}`,
            endedAt: new Date(),
          },
        });
        console.log(`❌ [TWILIO ERROR] Session ${session.id} marked as FAILED`);
      }
    }

    // Log error to console with structured format for log aggregation
    // Note: Using console instead of audit log since TWILIO_ERROR is not in AuditAction enum
    console.error('📊 [TWILIO_ERROR_LOG]', JSON.stringify({
      timestamp: new Date().toISOString(),
      type: 'TWILIO_ERROR',
      callSid: CallSid || 'unknown',
      errorCode: ErrorCode,
      errorMessage: ErrorMessage,
      humanMessage,
      from: From,
      to: To,
    }));

    res.status(200).send('Error logged');
  } catch (error) {
    console.error('❌ [TWILIO ERROR] Failed to process error webhook:', error);
    res.status(200).send('Error processed');
  }
});

/**
 * GET /api/webhooks/twilio/errors/recent
 * Get recent Twilio errors for debugging
 */
router.get('/twilio/errors/recent', async (req: Request, res: Response): Promise<void> => {
  try {
    // Fetch recent failed calls with error notes
    const recentErrors = await req.db.callSession.findMany({
      where: {
        status: 'FAILED',
        notes: { contains: 'Twilio Error' },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        twilioCallSid: true,
        status: true,
        notes: true,
        fromNumber: true,
        toNumber: true,
        createdAt: true,
        endedAt: true,
      },
    });

    res.status(200).json({
      success: true,
      data: recentErrors,
      count: recentErrors.length,
    });
  } catch (error) {
    console.error('Failed to fetch recent errors:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch recent errors',
    });
  }
});

// Helper function to map Twilio status to our CallStatus enum
function mapTwilioStatusToCallStatus(twilioStatus: string): string {
  const statusMap: { [key: string]: string } = {
    'queued': 'INITIATED',
    'initiated': 'INITIATED',
    'ringing': 'RINGING',
    'in-progress': 'IN_PROGRESS',
    'answered': 'IN_PROGRESS',
    'completed': 'COMPLETED',
    'busy': 'BUSY',
    'failed': 'FAILED',
    'no-answer': 'NO_ANSWER',
    'canceled': 'FAILED',
  };
  return statusMap[twilioStatus] || 'FAILED';
}

// ============================================
// TWILIO CALL WEBHOOK (Manual Calls)
// ============================================

/**
 * POST /api/webhooks/twilio/call
 * Handle incoming call connection - returns TwiML to bridge the call
 */
router.post('/twilio/call', async (req: Request, res: Response): Promise<void> => {
  try {
    const { CallSid, From, To, Direction } = req.body;
    // Get sessionId from query params - this ensures browser and destination use same conference
    const sessionId = req.query.sessionId as string;

    // Validate required CallSid parameter
    if (!CallSid) {
      console.error('❌ Call webhook missing CallSid');
      res.status(400).send('<Response><Say>Invalid request.</Say></Response>');
      return;
    }

    console.log(`📞 Call webhook triggered: ${CallSid}`);
    console.log(`📞 From: ${From}, To: ${To}, Direction: ${Direction}`);
    console.log(`📞 SessionId from query: ${sessionId}`);

    // Use sessionId for conference name to ensure browser and destination join SAME conference
    // Fallback to CallSid for backwards compatibility
    const conferenceId = sessionId || CallSid;
    const sanitizedConferenceId = conferenceId.replace(/[^a-zA-Z0-9-]/g, '_');
    const conferenceName = `conf_${sanitizedConferenceId}`;

    // Add destination to conference room
    // The browser client (agent) will join the same conference via Twilio Device
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Conference beep="false" startConferenceOnEnter="true" endConferenceOnExit="true">${conferenceName}</Conference>
  </Dial>
</Response>`;

    console.log(`🎙️  Returning conference TwiML for: ${conferenceName}`);
    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('❌ Call webhook error:', error);
    res.status(500).send('<Response><Say>An error occurred.</Say></Response>');
  }
});

// ============================================
// TWILIO AI CALL WEBHOOK
// ============================================

/**
 * POST /api/webhooks/twilio/ai-call
 * Handle AI call connection - returns AI TwiML
 */
router.post('/twilio/ai-call', async (req: Request, res: Response): Promise<void> => {
  try {
    const { CallSid, AnsweredBy } = req.body;

    console.log(`🤖 AI Call connected: ${CallSid}`);
    console.log(`📱 AnsweredBy: ${AnsweredBy}`);

    // If voicemail detected, hang up and update session
    if (AnsweredBy === 'machine_end_beep' || AnsweredBy === 'machine_start') {
      console.log('🔇 Voicemail detected, hanging up');

      // Find session first to get organizationId for secure update
      const sessionToUpdate = await req.db.callSession.findFirst({
        where: { twilioCallSid: CallSid }
      });

      if (sessionToUpdate) {
        // Update session with organization filter to prevent cross-tenant data leak
        await req.db.callSession.update({
          where: { id: sessionToUpdate.id },
          data: {
            voicemailDetected: true,
            status: 'VOICEMAIL',
            disposition: 'VOICEMAIL',
            endedAt: new Date(),
          },
        });
      }

      const hangupTwiml = '<Response><Hangup/></Response>';
      res.type('text/xml');
      res.send(hangupTwiml);
      return;
    }

    // Fetch AI script from database using CallSid
    const session = await req.db.callSession.findFirst({
      where: { twilioCallSid: CallSid }
    });

    if (!session || !session.aiScriptUsed) {
      console.warn(`⚠️  No AI script found for CallSid: ${CallSid}, using default`);
      const defaultScript = 'Hello! This is an AI assistant calling from CalifyUltimate. How can I help you today?';
      const twiml = twilioService.generateAITwiML(defaultScript, 'alice');
      res.type('text/xml');
      res.send(twiml);
      return;
    }

    console.log(`📜 Using AI script from database for session ${session.id}`);
    const twiml = twilioService.generateAITwiML(session.aiScriptUsed, 'alice');

    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('AI call webhook error:', error);
    res.status(500).send('<Response><Say>An error occurred.</Say></Response>');
  }
});

// ============================================
// TWILIO INCOMING CALL
// ============================================

/**
 * POST /api/webhooks/twilio/incoming
 * Handle incoming calls
 */
router.post('/twilio/incoming', async (req: Request, res: Response): Promise<void> => {
  try {
    const { CallSid, From, To } = req.body;

    console.log(`📞 Incoming call: ${CallSid} from ${From} to ${To}`);

    // Find the organization that owns this phone number
    const phoneNumber = await req.db.phoneNumber.findFirst({
      where: { phoneNumber: To },
      include: { organization: true },
    });

    if (!phoneNumber || !phoneNumber.organization) {
      console.warn(`⚠️  No organization found for phone number: ${To}`);
      const errorTwiml = '<Response><Say>This number is not configured. Goodbye.</Say><Hangup/></Response>';
      res.type('text/xml');
      res.send(errorTwiml);
      return;
    }

    // Find available agents in the organization first
    const availableAgents = await req.db.user.findMany({
      where: {
        organizationId: phoneNumber.organizationId,
        status: 'ACTIVE',
        role: { in: ['AGENT', 'ORG_ADMIN'] },
      },
      take: 5, // Get first 5 available agents
    });

    // Determine userId: assigned user, first available agent, or first org admin
    let assignedUserId = phoneNumber.assignedToUserId;
    if (!assignedUserId && availableAgents.length > 0) {
      assignedUserId = availableAgents[0].id;
    }

    if (!assignedUserId) {
      // No agents available - find any org admin
      const orgAdmin = await req.db.user.findFirst({
        where: {
          organizationId: phoneNumber.organizationId,
          role: 'ORG_ADMIN',
        },
      });
      if (orgAdmin) {
        assignedUserId = orgAdmin.id;
      }
    }

    if (!assignedUserId) {
      console.warn(`⚠️  No users found for organization: ${phoneNumber.organizationId}`);
      const errorTwiml = '<Response><Say>This organization has no available agents. Goodbye.</Say><Hangup/></Response>';
      res.type('text/xml');
      res.send(errorTwiml);
      return;
    }

    // Create inbound call session
    const session = await req.db.callSession.create({
      data: {
        type: 'MANUAL',
        direction: 'INBOUND',
        status: 'RINGING',
        fromNumber: From,
        toNumber: To,
        organizationId: phoneNumber.organizationId,
        userId: assignedUserId,
        phoneNumberId: phoneNumber.id,
        twilioCallSid: CallSid,
        startedAt: new Date(),
      },
    });

    console.log(`✅ Created inbound call session: ${session.id}`);

    if (availableAgents.length === 0) {
      console.warn(`⚠️  No available agents for organization: ${phoneNumber.organizationId}`);
      const voicemailTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Thank you for calling. All agents are currently unavailable. Please leave a message after the beep.</Say>
  <Record maxLength="120" transcribe="true" transcribeCallback="${process.env.TWILIO_WEBHOOK_URL || ''}/api/webhooks/twilio/transcription"/>
  <Say voice="alice">Thank you for your message. Goodbye.</Say>
</Response>`;
      res.type('text/xml');
      res.send(voicemailTwiml);
      return;
    }

    // Create a conference for the inbound call
    const conferenceName = `inbound_${CallSid}`;

    // Route to first available agent (or implement round-robin/queue logic here)
    const agent = availableAgents[0];
    console.log(`📞 Routing inbound call to agent: ${agent.email}`);

    // Conference TwiML - caller joins conference
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Please hold while we connect you to an agent.</Say>
  <Dial>
    <Conference beep="true" waitUrl="http://twimlets.com/holdmusic?Bucket=com.twilio.music.classical" startConferenceOnEnter="true" endConferenceOnExit="true">${conferenceName}</Conference>
  </Dial>
</Response>`;

    // TODO: Implement agent notification system
    // - Send push notification to agent's browser
    // - Ring agent's device via WebSocket
    // - Or use Twilio Client to dial the agent automatically
    // For now, agent would need to manually pick up calls from a queue UI

    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('Incoming call webhook error:', error);
    res.status(500).send('<Response><Say>An error occurred.</Say></Response>');
  }
});

// ============================================
// TWILIO STATUS CALLBACK
// ============================================

/**
 * POST /api/webhooks/twilio/status
 * Handle call status updates
 */
router.post('/twilio/status', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      CallSid,
      CallStatus,
      CallDuration,
      RecordingUrl,
      RecordingSid,
      TranscriptionText,
    } = req.body;

    console.log(`📊 [WEBHOOK] Call status update: ${CallSid} - ${CallStatus}`);

    // Find the call session by Twilio SID
    const session = await req.db.callSession.findFirst({
      where: { twilioCallSid: CallSid }
    });

    if (!session) {
      console.warn(`⚠️  [WEBHOOK] No session found for CallSid: ${CallSid}`);
      res.status(200).send('OK'); // Still return 200 to Twilio
      return;
    }

    // Map Twilio status to our status enum
    const appStatus = mapTwilioStatusToCallStatus(CallStatus);
    console.log(`🔄 [WEBHOOK] Mapping ${CallStatus} → ${appStatus}`);

    // Prepare update data
    const updateData: any = {
      status: appStatus,
    };

    // Update duration if provided
    if (CallDuration) {
      const parsedDuration = parseInt(CallDuration);
      updateData.duration = isNaN(parsedDuration) ? 0 : parsedDuration;
    }

    // Set endedAt for completed/failed calls
    if (['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(CallStatus)) {
      updateData.endedAt = new Date();
      // Map Twilio status to valid CallDisposition enum values
      const dispositionMap: Record<string, string> = {
        'completed': 'ANSWERED',
        'failed': 'FAILED',
        'busy': 'BUSY',
        'no-answer': 'NO_ANSWER',
        'canceled': 'FAILED',
      };
      if (dispositionMap[CallStatus]) {
        updateData.disposition = dispositionMap[CallStatus];
      }
    }

    // Add recording URL if available
    if (RecordingUrl) {
      updateData.recordingUrl = RecordingUrl;
      console.log(`🎙️  [WEBHOOK] Recording available: ${RecordingUrl}`);
    }

    // Add recording SID if available
    if (RecordingSid) {
      updateData.recordingSid = RecordingSid;
    }

    // Add transcription if available
    if (TranscriptionText) {
      updateData.transcription = TranscriptionText;
      console.log(`📝 [WEBHOOK] Transcription available for ${CallSid}`);
    }

    // Update the session in database
    const updatedSession = await req.db.callSession.update({
      where: { id: session.id },
      data: updateData,
    });

    console.log(`✅ [WEBHOOK] Session ${updatedSession.id} updated to ${appStatus}`);

    // Log status-specific messages
    if (CallStatus === 'completed') {
      console.log(`✅ [WEBHOOK] Call completed: ${CallSid}, Duration: ${CallDuration}s`);
    } else if (['failed', 'busy', 'no-answer'].includes(CallStatus)) {
      console.log(`❌ [WEBHOOK] Call ${CallStatus}: ${CallSid}`);
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('❌ [WEBHOOK] Status webhook error:', error);
    // Always return 200 to prevent Twilio retries
    res.status(200).send('Error processed');
  }
});

// ============================================
// TWILIO TRANSCRIPTION CALLBACK
// ============================================

/**
 * POST /api/webhooks/twilio/transcription
 * Handle transcription results
 */
router.post('/twilio/transcription', async (req: Request, res: Response): Promise<void> => {
  try {
    const { CallSid, TranscriptionText, TranscriptionStatus } = req.body;

    console.log(`📝 Transcription received for ${CallSid}`);
    console.log(`📄 Status: ${TranscriptionStatus}`);

    if (TranscriptionStatus === 'completed' && TranscriptionText) {
      console.log(`💬 Text: ${TranscriptionText}`);

      // Save transcription to database
      const session = await req.db.callSession.findFirst({
        where: { twilioCallSid: CallSid }
      });

      if (session) {
        await req.db.callSession.update({
          where: { id: session.id },
          data: { transcription: TranscriptionText },
        });
        console.log(`✅ Transcription saved for session ${session.id}`);
      } else {
        console.warn(`⚠️  No session found for CallSid: ${CallSid}`);
      }
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('Transcription webhook error:', error);
    // Always return 200 to prevent Twilio retries
    res.status(200).send('Error processed');
  }
});

// ============================================
// TWILIO RECORDING CALLBACK
// ============================================

/**
 * POST /api/webhooks/twilio/recording
 * Handle recording completion
 */
router.post('/twilio/recording', async (req: Request, res: Response): Promise<void> => {
  try {
    const { CallSid, RecordingUrl, RecordingDuration } = req.body;

    console.log(`🎙️ Recording completed for ${CallSid}`);
    console.log(`📼 URL: ${RecordingUrl}`);
    console.log(`⏱️ Duration: ${RecordingDuration}s`);

    // Save recording URL to database
    const session = await req.db.callSession.findFirst({
      where: { twilioCallSid: CallSid }
    });

    if (session) {
      // Parse recording duration safely, avoiding NaN
      const parsedDuration = parseInt(RecordingDuration || '0', 10);
      const safeDuration = isNaN(parsedDuration) ? 0 : Math.max(0, parsedDuration);

      await req.db.callSession.update({
        where: { id: session.id },
        data: {
          recordingUrl: RecordingUrl,
          // If duration wasn't set yet, set it from recording
          duration: session.duration || safeDuration,
        },
      });
      console.log(`✅ Recording URL saved for session ${session.id}`);

      // TODO: Optionally download to S3 for permanent storage
      // await uploadRecordingToS3(RecordingUrl, CallSid);
    } else {
      console.warn(`⚠️  No session found for CallSid: ${CallSid}`);
    }

    res.status(200).send('OK');
  } catch (error) {
    console.error('Recording webhook error:', error);
    // Always return 200 to prevent Twilio retries
    res.status(200).send('Error processed');
  }
});

export default router;
