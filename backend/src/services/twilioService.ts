/**
 * Twilio Service
 * Handles phone call operations using Twilio API
 */

import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const webhookUrl = process.env.TWILIO_WEBHOOK_URL;

// Validate required environment variables
if (!accountSid || !authToken || !twilioPhoneNumber) {
  console.warn('⚠️  Twilio credentials not configured. Real calling will not work.');
  console.warn('⚠️  TWILIO_ACCOUNT_SID:', accountSid ? 'SET' : 'MISSING');
  console.warn('⚠️  TWILIO_AUTH_TOKEN:', authToken ? 'SET' : 'MISSING');
  console.warn('⚠️  TWILIO_PHONE_NUMBER:', twilioPhoneNumber || 'MISSING');
} else {
  console.log('✅ Twilio credentials configured');
  console.log('📞 Twilio FROM number:', twilioPhoneNumber);
  console.log('🌐 Webhook URL:', webhookUrl || 'NOT SET (using relative paths)');

  // Validate TwiML App SID
  const twimlAppSid = process.env.TWILIO_TWIML_APP_SID;
  if (!twimlAppSid) {
    console.warn('⚠️  TWILIO_TWIML_APP_SID not set - Voice SDK browser calls will NOT work!');
    console.warn('⚠️  Create a TwiML App at: https://console.twilio.com/us1/develop/voice/manage/twiml-apps');
  } else {
    console.log('✅ TwiML App SID:', twimlAppSid);
  }

  // Warn if webhook URL looks like localhost
  if (webhookUrl && (webhookUrl.includes('localhost') || webhookUrl.includes('127.0.0.1'))) {
    console.warn('⚠️  TWILIO_WEBHOOK_URL points to localhost - Twilio cannot reach this!');
    console.warn('⚠️  Use ngrok or a public URL for webhooks to work.');
  }

  // Warn if webhook URL uses unreliable tunneling services
  if (webhookUrl && (webhookUrl.includes('loca.lt') || webhookUrl.includes('localtunnel'))) {
    console.warn('⚠️  TWILIO_WEBHOOK_URL uses localtunnel which is unreliable.');
    console.warn('⚠️  Consider using ngrok or deploying to a real server.');
  }
}

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

export interface MakeCallOptions {
  to: string;
  from?: string;
  url?: string;
  statusCallback?: string;
  statusCallbackEvent?: string[];
  record?: boolean;
  timeout?: number;
  machineDetection?: 'Enable' | 'DetectMessageEnd';
}

export interface CallStatus {
  callSid: string;
  status: string;
  duration?: string;
  from: string;
  to: string;
  startTime?: Date;
  endTime?: Date;
}

class TwilioService {
  /**
   * Initiate an outbound phone call
   */
  async makeCall(options: MakeCallOptions): Promise<CallStatus | null> {
    if (!client) {
      console.error('❌ Twilio client not initialized. Check your credentials.');
      throw new Error('Twilio service not available');
    }

    console.log('📞 [TWILIO] Initiating call...');
    console.log('📞 [TWILIO] TO:', options.to);
    console.log('📞 [TWILIO] FROM:', options.from || twilioPhoneNumber);
    console.log('📞 [TWILIO] URL:', options.url || `${webhookUrl}/call`);
    console.log('📞 [TWILIO] Status Callback:', options.statusCallback || `${webhookUrl}/status`);

    try {
      const callParams = {
        to: options.to,
        from: options.from || twilioPhoneNumber!,
        url: options.url || `${webhookUrl}/call`,
        statusCallback: options.statusCallback || `${webhookUrl}/status`,
        statusCallbackEvent: options.statusCallbackEvent || ['initiated', 'ringing', 'answered', 'completed'],
        record: options.record || false,
        timeout: options.timeout || 60,
        machineDetection: options.machineDetection || 'Enable',
      };

      console.log('📞 [TWILIO] Call parameters:', JSON.stringify(callParams, null, 2));

      const call = await client.calls.create(callParams);

      console.log('✅ [TWILIO] Call initiated successfully!');
      console.log('✅ [TWILIO] Call SID:', call.sid);
      console.log('✅ [TWILIO] Call Status:', call.status);

      return {
        callSid: call.sid,
        status: call.status,
        from: call.from,
        to: call.to,
        startTime: call.dateCreated,
      };
    } catch (error: any) {
      console.error('❌ [TWILIO] Call failed!');
      console.error('❌ [TWILIO] Error Code:', error.code);
      console.error('❌ [TWILIO] Error Message:', error.message);
      console.error('❌ [TWILIO] More Info:', error.moreInfo);
      console.error('❌ [TWILIO] Full Error:', JSON.stringify(error, null, 2));

      // Provide helpful error messages based on common Twilio error codes
      let userFriendlyMessage = error.message;
      if (error.code === 21217 || error.code === 21212) {
        userFriendlyMessage = 'The destination phone number is not verified. For Twilio trial accounts, you must verify phone numbers at https://console.twilio.com/';
      } else if (error.code === 11200) {
        userFriendlyMessage = 'Webhook URL is not accessible. Please use ngrok or a public URL instead of localhost.';
      } else if (error.code === 21608) {
        userFriendlyMessage = 'The FROM phone number is invalid or not active.';
      } else if (error.code === 20003) {
        userFriendlyMessage = 'Authentication failed. Check your Twilio Account SID and Auth Token.';
      }

      throw new Error(userFriendlyMessage);
    }
  }

  /**
   * Get call details by SID
   */
  async getCall(callSid: string): Promise<CallStatus | null> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      const call = await client.calls(callSid).fetch();

      return {
        callSid: call.sid,
        status: call.status,
        duration: call.duration,
        from: call.from,
        to: call.to,
        startTime: call.dateCreated,
        endTime: call.endTime,
      };
    } catch (error: any) {
      console.error('❌ Failed to fetch call:', error.message);
      return null;
    }
  }

  /**
   * End an active call
   */
  async endCall(callSid: string): Promise<boolean> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      await client.calls(callSid).update({ status: 'completed' });
      console.log(`✅ Call ended: ${callSid}`);
      return true;
    } catch (error: any) {
      console.error('❌ Failed to end call:', error.message);
      return false;
    }
  }

  /**
   * Generate TwiML for basic call flow
   */
  generateTwiML(message: string, voice: string = 'alice'): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}">${message}</Say>
  <Pause length="1"/>
</Response>`;
  }

  /**
   * Generate TwiML to bridge outbound call
   */
  generateDialTwiML(toNumber: string, options: {
    greeting?: string,
    voice?: string,
    timeout?: number
  } = {}): string {
    const { greeting, voice = 'alice', timeout = 60 } = options;

    let twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>`;

    if (greeting) {
      twiml += `
  <Say voice="${voice}">${greeting}</Say>`;
    }

    twiml += `
  <Dial timeout="${timeout}" callerId="${twilioPhoneNumber}">
    <Number>${toNumber}</Number>
  </Dial>
  <Say voice="${voice}">The call has ended. Goodbye.</Say>
</Response>`;

    return twiml;
  }

  /**
   * Generate TwiML for AI-powered call
   */
  generateAITwiML(aiScript: string, voice: string = 'alice'): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="${voice}">${aiScript}</Say>
  <Record maxLength="120" transcribe="true" transcribeCallback="${webhookUrl}/transcription"/>
  <Pause length="2"/>
</Response>`;
  }

  /**
   * Generate TwiML for gathering DTMF input
   */
  generateGatherTwiML(message: string, actionUrl: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather action="${actionUrl}" numDigits="1" timeout="10">
    <Say>${message}</Say>
  </Gather>
  <Say>We didn't receive any input. Goodbye!</Say>
</Response>`;
  }

  /**
   * Check if Twilio is configured
   */
  isConfigured(): boolean {
    return !!client;
  }

  /**
   * Get available phone numbers
   */
  async getAvailableNumbers(countryCode: string = 'US', areaCode?: string): Promise<any[]> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      const numbers = await client.availablePhoneNumbers(countryCode)
        .local.list({
          areaCode: areaCode ? parseInt(areaCode, 10) : undefined,
          limit: 20,
        });

      return numbers.map(num => ({
        phoneNumber: num.phoneNumber,
        locality: num.locality,
        region: num.region,
        capabilities: num.capabilities,
      }));
    } catch (error: any) {
      console.error('❌ Failed to fetch available numbers:', error.message);
      return [];
    }
  }

  /**
   * Purchase a phone number
   */
  async purchaseNumber(phoneNumber: string): Promise<any> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      const number = await client.incomingPhoneNumbers.create({
        phoneNumber: phoneNumber,
        voiceUrl: `${webhookUrl}/incoming`,
        statusCallback: `${webhookUrl}/status`,
      });

      console.log(`✅ Phone number purchased: ${number.phoneNumber}`);
      return {
        sid: number.sid,
        phoneNumber: number.phoneNumber,
        capabilities: number.capabilities,
      };
    } catch (error: any) {
      console.error('❌ Failed to purchase number:', error.message);
      throw new Error(`Failed to purchase number: ${error.message}`);
    }
  }

  /**
   * Release a phone number from Twilio
   */
  async releaseNumber(twilioSid: string): Promise<boolean> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      await client.incomingPhoneNumbers(twilioSid).remove();
      console.log(`✅ Phone number released: ${twilioSid}`);
      return true;
    } catch (error: any) {
      console.error('❌ Failed to release number:', error.message);
      throw new Error(`Failed to release number: ${error.message}`);
    }
  }

  /**
   * Generate Twilio Access Token for browser client
   * Allows browser to connect as a Twilio client device for audio
   */
  generateAccessToken(identity: string): string {
    if (!accountSid || !authToken) {
      throw new Error('Twilio credentials not configured');
    }

    const twimlAppSid = process.env.TWILIO_TWIML_APP_SID;
    if (!twimlAppSid) {
      throw new Error('TWILIO_TWIML_APP_SID not configured. Create a TwiML App at https://console.twilio.com/us1/develop/voice/manage/twiml-apps');
    }

    const { jwt } = twilio;
    const { VoiceGrant } = jwt.AccessToken;

    // Use API Key/Secret if available, otherwise fall back to Account SID/Auth Token
    const apiKey = process.env.TWILIO_API_KEY || accountSid;
    const apiSecret = process.env.TWILIO_API_SECRET || authToken;

    console.log('🔑 Generating access token with:');
    console.log('   Account SID:', accountSid);
    console.log('   Using API Key:', !!process.env.TWILIO_API_KEY);
    console.log('   API Key:', apiKey);
    console.log('   API Secret length:', apiSecret?.length || 0);
    console.log('   TwiML App SID:', twimlAppSid);
    console.log('   Identity:', identity);

    // Validate API Key format if using custom key
    if (process.env.TWILIO_API_KEY && !process.env.TWILIO_API_KEY.startsWith('SK')) {
      console.error('⚠️  TWILIO_API_KEY does not start with SK - this is likely invalid!');
      console.error('⚠️  Expected format: SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx');
    }

    // Create an access token
    const token = new jwt.AccessToken(
      accountSid,
      apiKey,
      apiSecret,
      { identity, ttl: 3600 } // 1 hour expiration
    );

    // Create a Voice grant for this token
    const voiceGrant = new VoiceGrant({
      outgoingApplicationSid: twimlAppSid,
      incomingAllow: true,
    });

    token.addGrant(voiceGrant);

    console.log(`🔑 Generated access token for identity: ${identity}`);
    return token.toJwt();
  }

  /**
   * Create or get a conference room
   * Used to bridge agent (browser) and destination phone
   */
  async createConference(conferenceName: string, options: {
    statusCallback?: string;
    statusCallbackEvent?: string[];
  } = {}): Promise<any> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    // Note: Twilio conferences are created dynamically when first participant joins via TwiML
    // This method returns a placeholder - actual conference is created via TwiML <Dial><Conference>
    console.log(`🎙️  Conference room prepared: ${conferenceName}`);
    return {
      sid: `CF_${Date.now()}`,
      friendlyName: conferenceName,
      statusCallback: options.statusCallback,
      statusCallbackEvent: options.statusCallbackEvent || ['start', 'end'],
    };
  }

  /**
   * Add participant to conference
   */
  async addToConference(conferenceName: string, phoneNumber: string, options: {
    from?: string;
    statusCallback?: string;
  } = {}): Promise<any> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      const participant = await client.conferences(conferenceName)
        .participants
        .create({
          from: options.from || twilioPhoneNumber!,
          to: phoneNumber,
          statusCallback: options.statusCallback,
          statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
        });

      console.log(`👤 Added participant ${phoneNumber} to conference ${conferenceName}`);
      return participant;
    } catch (error: any) {
      console.error('❌ Failed to add participant to conference:', error.message);
      throw new Error(`Failed to add participant: ${error.message}`);
    }
  }

  /**
   * Send SMS/MMS message
   */
  async sendSMS(options: {
    to: string;
    from: string;
    body: string;
    mediaUrls?: string[];
  }): Promise<any> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    console.log('💬 [TWILIO] Sending SMS...');
    console.log('💬 [TWILIO] TO:', options.to);
    console.log('💬 [TWILIO] FROM:', options.from);
    console.log('💬 [TWILIO] BODY:', options.body);

    try {
      const message = await client.messages.create({
        to: options.to,
        from: options.from,
        body: options.body,
        mediaUrl: options.mediaUrls,
        statusCallback: `${webhookUrl}/sms-status`,
      });

      console.log('✅ [TWILIO] SMS sent successfully!');
      console.log('✅ [TWILIO] Message SID:', message.sid);
      console.log('✅ [TWILIO] Status:', message.status);

      return {
        messageSid: message.sid,
        status: message.status,
        from: message.from,
        to: message.to,
        body: message.body,
        dateCreated: message.dateCreated,
      };
    } catch (error: any) {
      console.error('❌ [TWILIO] SMS failed!');
      console.error('❌ [TWILIO] Error Code:', error.code);
      console.error('❌ [TWILIO] Error Message:', error.message);

      let userFriendlyMessage = error.message;
      if (error.code === 21211) {
        userFriendlyMessage = 'Invalid phone number format. Please use E.164 format (e.g., +14155551234).';
      } else if (error.code === 21614) {
        userFriendlyMessage = 'The destination number is not valid or cannot receive SMS.';
      } else if (error.code === 21408) {
        userFriendlyMessage = 'Permission denied. The FROM number may not have SMS capability.';
      }

      throw new Error(userFriendlyMessage);
    }
  }

  /**
   * Get SMS message details by SID
   */
  async getSMS(messageSid: string): Promise<any> {
    if (!client) {
      throw new Error('Twilio client not initialized');
    }

    try {
      const message = await client.messages(messageSid).fetch();

      return {
        messageSid: message.sid,
        status: message.status,
        from: message.from,
        to: message.to,
        body: message.body,
        dateCreated: message.dateCreated,
        dateSent: message.dateSent,
        errorCode: message.errorCode,
        errorMessage: message.errorMessage,
      };
    } catch (error: any) {
      console.error('❌ Failed to fetch SMS:', error.message);
      return null;
    }
  }
}

export const twilioService = new TwilioService();
