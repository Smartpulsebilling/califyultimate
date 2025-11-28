/**
 * Voice Routes
 * Handles Twilio Voice SDK client connections and tokens
 */

import { Router, Request, Response } from 'express';
import { twilioService } from '../services/twilioService';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * GET /api/voice/token
 * Generate Twilio access token for browser client
 * Allows browser to connect as a Twilio device for audio
 */
router.get('/token', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = (req as any).user;

    if (!user || !user.id) {
      res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
      return;
    }

    // Generate unique identity for this user's browser client
    const identity = `user_${user.id}_${Date.now()}`;

    console.log(`🔑 Generating access token for user: ${user.email} (${identity})`);

    // Generate Twilio access token
    const token = twilioService.generateAccessToken(identity);

    res.status(200).json({
      success: true,
      data: {
        token,
        identity,
      },
    });
  } catch (error: any) {
    console.error('❌ Failed to generate access token:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate access token',
    });
  }
});

/**
 * POST /api/voice/connect
 * Handle browser client connection to conference
 * This is called when device.connect() is invoked from the browser
 */
router.post('/connect', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { conferenceName } = req.body;

    console.log(`🎙️  Browser connecting to conference: ${conferenceName}`);

    if (!conferenceName) {
      res.status(400).send('<Response><Say>Conference name is required.</Say></Response>');
      return;
    }

    // Return TwiML to connect browser to the conference
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Conference beep="false" startConferenceOnEnter="true" endConferenceOnExit="true">${conferenceName}</Conference>
  </Dial>
</Response>`;

    console.log(`✅ Returning conference TwiML for browser connection to: ${conferenceName}`);
    res.type('text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('❌ Browser connect error:', error);
    res.status(500).send('<Response><Say>An error occurred connecting to the conference.</Say></Response>');
  }
});

export default router;
