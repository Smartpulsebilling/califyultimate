/**
 * Twilio Webhooks
 * Handle callbacks from Twilio for call events
 */

import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { twilioService } from '../services/twilioService';

const router = Router();
const prisma = new PrismaClient();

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

    console.log(`📞 Call webhook triggered: ${CallSid}`);
    console.log(`📞 From: ${From}, To: ${To}, Direction: ${Direction}`);
    console.log(`📞 Full webhook payload:`, JSON.stringify(req.body, null, 2));

    // Create conference room name using CallSid for uniqueness
    const conferenceName = `call_${CallSid}`;

    // Add destination to conference room
    // The browser client (agent) will join the same conference via Twilio Device
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Please wait while we connect you.</Say>
  <Dial>
    <Conference beep="true" startConferenceOnEnter="true" endConferenceOnExit="false">${conferenceName}</Conference>
  </Dial>
</Response>`;

    console.log(`🎙️  Returning conference TwiML for: ${conferenceName}`);
    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('Call webhook error:', error);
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

      // Update session to mark voicemail detected
      await prisma.callSession.updateMany({
        where: { twilioCallSid: CallSid },
        data: {
          voicemailDetected: true,
          status: 'VOICEMAIL',
          disposition: 'VOICEMAIL',
          endedAt: new Date(),
        },
      });

      const hangupTwiml = '<Response><Hangup/></Response>';
      res.type('text/xml');
      res.send(hangupTwiml);
      return;
    }

    // Fetch AI script from database using CallSid
    const session = await prisma.callSession.findFirst({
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
    const phoneNumber = await prisma.phoneNumber.findFirst({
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

    // Create inbound call session
    const session = await prisma.callSession.create({
      data: {
        type: 'MANUAL',
        direction: 'INBOUND',
        status: 'RINGING',
        fromNumber: From,
        toNumber: To,
        organizationId: phoneNumber.organizationId,
        userId: phoneNumber.assignedToUserId || phoneNumber.organizationId, // Use assigned user or org admin
        phoneNumberId: phoneNumber.id,
        twilioCallSid: CallSid,
        startedAt: new Date(),
      },
    });

    console.log(`✅ Created inbound call session: ${session.id}`);

    // Find available agents in the organization
    const availableAgents = await prisma.user.findMany({
      where: {
        organizationId: phoneNumber.organizationId,
        status: 'ACTIVE',
        role: { in: ['AGENT', 'ORG_ADMIN'] },
      },
      take: 5, // Get first 5 available agents
    });

    if (availableAgents.length === 0) {
      console.warn(`⚠️  No available agents for organization: ${phoneNumber.organizationId}`);
      const voicemailTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="alice">Thank you for calling. All agents are currently unavailable. Please leave a message after the beep.</Say>
  <Record maxLength="120" transcribe="true" transcribeCallback="/api/webhooks/twilio/transcription"/>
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
      RecordingSid: _RecordingSid,
      TranscriptionText: _TranscriptionText,
    } = req.body;

    console.log(`📊 [WEBHOOK] Call status update: ${CallSid} - ${CallStatus}`);

    // Find the call session by Twilio SID
    const session = await prisma.callSession.findFirst({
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
      updateData.duration = parseInt(CallDuration);
    }

    // Set endedAt for completed/failed calls
    if (['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(CallStatus)) {
      updateData.endedAt = new Date();
      updateData.disposition = CallStatus.toUpperCase().replace('-', '_');
    }

    // Add recording URL if available
    if (RecordingUrl) {
      updateData.recordingUrl = RecordingUrl;
      console.log(`🎙️  [WEBHOOK] Recording available: ${RecordingUrl}`);
    }

    // Update the session in database
    const updatedSession = await prisma.callSession.update({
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
    res.status(500).send('Error');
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
      const session = await prisma.callSession.findFirst({
        where: { twilioCallSid: CallSid }
      });

      if (session) {
        await prisma.callSession.update({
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
    res.status(500).send('Error');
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
    const session = await prisma.callSession.findFirst({
      where: { twilioCallSid: CallSid }
    });

    if (session) {
      await prisma.callSession.update({
        where: { id: session.id },
        data: {
          recordingUrl: RecordingUrl,
          // If duration wasn't set yet, set it from recording
          duration: session.duration || parseInt(RecordingDuration || '0'),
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
    res.status(500).send('Error');
  }
});

export default router;
