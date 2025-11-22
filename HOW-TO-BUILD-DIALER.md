# How to Build the AI Dialer Feature

## Current Status

Your system has:
- ✅ Backend API endpoints for calling (already coded)
- ✅ Database models for call sessions
- ✅ Authentication system
- ✅ Basic UI structure
- ❌ **Missing: Actual Dialer UI pages**
- ❌ **Missing: Third-party integrations (Twilio, OpenAI)**

---

## Method 1: Build Manual Dialer UI (Easiest - Start Here)

This creates a simple click-to-call interface without AI.

### Step 1: Create Dialer Page Component

**File:** `frontend/src/pages/DialerPage.jsx`

```javascript
import { useState } from 'react';
import { Phone, PhoneOff, Mic, MicOff } from 'lucide-react';
import { sessionsAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function DialerPage() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [calling, setCalling] = useState(false);
  const [currentCall, setCurrentCall] = useState(null);
  const [muted, setMuted] = useState(false);

  // Format phone number as user types
  const formatPhoneNumber = (value) => {
    const phone = value.replace(/\D/g, '');
    if (phone.length <= 3) return phone;
    if (phone.length <= 6) return `(${phone.slice(0, 3)}) ${phone.slice(3)}`;
    return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6, 10)}`;
  };

  const handleNumberInput = (digit) => {
    if (phoneNumber.replace(/\D/g, '').length < 10) {
      setPhoneNumber(formatPhoneNumber(phoneNumber + digit));
    }
  };

  const handleBackspace = () => {
    const numbers = phoneNumber.replace(/\D/g, '');
    setPhoneNumber(formatPhoneNumber(numbers.slice(0, -1)));
  };

  const makeCall = async () => {
    const cleanNumber = phoneNumber.replace(/\D/g, '');

    if (cleanNumber.length !== 10) {
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }

    setCalling(true);
    try {
      const response = await sessionsAPI.startManualCall({
        toNumber: `+1${cleanNumber}`,
        fromNumberId: 'your-twilio-number-id', // You'll get this from Twilio
        notes: 'Manual call from dialer'
      });

      if (response.data.success) {
        setCurrentCall(response.data.data.session);
        toast.success('Call initiated!');
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to make call');
      setCalling(false);
    }
  };

  const endCall = async () => {
    if (!currentCall) return;

    try {
      await sessionsAPI.endSession(currentCall.id, {
        endedBy: 'USER',
        notes: 'Call ended by user'
      });

      toast.success('Call ended');
      setCurrentCall(null);
      setCalling(false);
      setPhoneNumber('');
    } catch (error) {
      toast.error('Failed to end call');
    }
  };

  return (
    <div className="min-h-screen bg-dark-primary p-8">
      <div className="max-w-md mx-auto">

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-display font-bold bg-gradient-primary bg-clip-text text-transparent mb-2">
            Dialer
          </h1>
          <p className="text-gray-400">Make manual calls</p>
        </div>

        {/* Call Status */}
        {currentCall && (
          <div className="glass-card p-6 mb-6 text-center">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-primary flex items-center justify-center animate-pulse">
              <Phone className="w-10 h-10 text-white" />
            </div>
            <p className="text-xl font-semibold text-white mb-2">{phoneNumber}</p>
            <p className="text-gray-400 mb-4">Calling...</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => setMuted(!muted)}
                className={`p-4 rounded-full ${muted ? 'bg-red-500' : 'bg-gray-600'}`}
              >
                {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>
            </div>
          </div>
        )}

        {/* Phone Number Display */}
        <div className="glass-card p-6 mb-6">
          <input
            type="text"
            value={phoneNumber}
            readOnly
            placeholder="Enter phone number"
            className="w-full text-3xl text-center bg-transparent text-white outline-none font-mono"
          />
        </div>

        {/* Dialpad */}
        <div className="glass-card p-6 mb-6">
          <div className="grid grid-cols-3 gap-4">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((digit) => (
              <button
                key={digit}
                onClick={() => handleNumberInput(digit)}
                disabled={calling}
                className="h-16 rounded-xl bg-dark-elevated hover:bg-dark-card border border-gray-600 text-white text-2xl font-semibold transition-all hover:scale-105 disabled:opacity-50"
              >
                {digit}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <button
            onClick={handleBackspace}
            disabled={calling || !phoneNumber}
            className="flex-1 py-4 rounded-xl bg-gray-600 text-white font-medium hover:bg-gray-500 transition-all disabled:opacity-50"
          >
            Delete
          </button>

          {!currentCall ? (
            <button
              onClick={makeCall}
              disabled={calling || phoneNumber.replace(/\D/g, '').length !== 10}
              className="flex-1 py-4 rounded-xl bg-gradient-primary text-white font-medium shadow-glow hover:shadow-neon-blue transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Phone className="w-5 h-5" />
              Call
            </button>
          ) : (
            <button
              onClick={endCall}
              className="flex-1 py-4 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-all flex items-center justify-center gap-2"
            >
              <PhoneOff className="w-5 h-5" />
              End Call
            </button>
          )}
        </div>

        {/* Recent Calls Preview */}
        <div className="mt-8 glass-card p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Recent Calls</h3>
          <p className="text-gray-400 text-center py-4">No recent calls</p>
        </div>

      </div>
    </div>
  );
}
```

### Step 2: Add Route to App.jsx

```javascript
import DialerPage from './pages/DialerPage';

// Inside your Routes:
<Route path="/dialer" element={<ProtectedRoute><DialerPage /></ProtectedRoute>} />
```

### Step 3: Update Navigation in Dashboard

Add a link to the dialer in your dashboard navigation.

---

## Method 2: Build AI Dialer with Voice AI

This requires integrating third-party services.

### Required Services:

1. **Twilio** - For phone calls
2. **OpenAI** - For AI conversation
3. **ElevenLabs** - For AI voice (optional, OpenAI has TTS too)

### Step 1: Get Twilio Account

1. Go to https://www.twilio.com/try-twilio
2. Sign up for free trial ($15 credit)
3. Get your credentials:
   - Account SID
   - Auth Token
4. Buy a phone number ($1/month)
5. Copy Phone Number SID

### Step 2: Get OpenAI API Key

1. Go to https://platform.openai.com/
2. Create account
3. Add payment method (pay-as-you-go)
4. Generate API key
5. Save it securely

### Step 3: Update Backend .env

```env
# Twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE_NUMBER=+1234567890

# OpenAI
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxx
OPENAI_MODEL=gpt-4
```

### Step 4: Install Twilio SDK in Backend

```bash
cd backend
npm install twilio @twilio/voice-sdk
npm install openai
```

### Step 5: Create Twilio Service

**File:** `backend/src/services/twilioService.ts`

```typescript
import twilio from 'twilio';

const accountSid = process.env.TWILIO_ACCOUNT_SID!;
const authToken = process.env.TWILIO_AUTH_TOKEN!;
const twilioNumber = process.env.TWILIO_PHONE_NUMBER!;

const client = twilio(accountSid, authToken);

export const twilioService = {
  // Make outbound call
  async makeCall(toNumber: string, callbackUrl: string) {
    try {
      const call = await client.calls.create({
        to: toNumber,
        from: twilioNumber,
        url: callbackUrl, // TwiML instructions
        statusCallback: `${process.env.API_URL}/api/webhooks/twilio/status`,
        statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
        record: true, // Record the call
      });

      return call;
    } catch (error) {
      console.error('Twilio call error:', error);
      throw error;
    }
  },

  // Generate TwiML for AI voice
  generateAITwiML(greeting: string, gatherUrl: string) {
    const twiml = new twilio.twiml.VoiceResponse();

    // Play AI greeting
    twiml.say({
      voice: 'Polly.Joanna',
    }, greeting);

    // Listen for user response
    twiml.gather({
      input: ['speech'],
      action: gatherUrl,
      speechTimeout: 3,
      language: 'en-US',
    });

    return twiml.toString();
  },

  // End call
  async endCall(callSid: string) {
    await client.calls(callSid).update({ status: 'completed' });
  },
};
```

### Step 6: Create OpenAI Service

**File:** `backend/src/services/openaiService.ts`

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export const openaiService = {
  // Generate AI response
  async generateResponse(conversationHistory: any[], userInput: string) {
    const messages = [
      {
        role: 'system',
        content: 'You are a friendly sales assistant making outbound calls. Keep responses brief and natural.'
      },
      ...conversationHistory,
      { role: 'user', content: userInput }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages,
      max_tokens: 150,
      temperature: 0.7,
    });

    return response.choices[0].message.content;
  },

  // Convert text to speech
  async textToSpeech(text: string) {
    const mp3 = await openai.audio.speech.create({
      model: 'tts-1',
      voice: 'alloy',
      input: text,
    });

    return Buffer.from(await mp3.arrayBuffer());
  },

  // Convert speech to text
  async speechToText(audioFile: Buffer) {
    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
    });

    return transcription.text;
  },
};
```

### Step 7: Update Sessions Route

**File:** `backend/src/routes/sessions.ts`

```typescript
import { twilioService } from '../services/twilioService';
import { openaiService } from '../services/openaiService';

// Start AI call
router.post('/ai', authenticate, async (req, res) => {
  try {
    const { toNumber, aiScript, campaignId } = req.body;

    // Create session in database
    const session = await req.db.callSession.create({
      data: {
        type: 'AI',
        toNumber,
        aiScriptUsed: aiScript,
        status: 'INITIATED',
        userId: req.user.userId,
        organizationId: req.user.organizationId,
        campaignId,
      },
    });

    // Make Twilio call
    const callbackUrl = `${process.env.API_URL}/api/webhooks/twilio/ai/${session.id}`;
    const call = await twilioService.makeCall(toNumber, callbackUrl);

    // Update session with Twilio SID
    await req.db.callSession.update({
      where: { id: session.id },
      data: {
        externalId: call.sid,
        startedAt: new Date(),
      },
    });

    res.status(201).json({
      success: true,
      data: { session, callSid: call.sid },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});
```

### Step 8: Create Twilio Webhooks

**File:** `backend/src/routes/webhooks.ts`

```typescript
import express from 'express';
import { twilioService } from '../services/twilioService';
import { openaiService } from '../services/openaiService';

const router = express.Router();

// AI call webhook - handles conversation
router.post('/twilio/ai/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const { SpeechResult, CallSid } = req.body;

  // Get session from database
  const session = await req.db.callSession.findUnique({
    where: { id: sessionId },
  });

  if (!session) {
    return res.status(404).send('Session not found');
  }

  // Get conversation history
  let conversationHistory = session.conversationLog || [];

  // Generate AI response
  let aiResponse = session.aiScriptUsed; // Initial greeting

  if (SpeechResult) {
    // User said something, generate AI response
    aiResponse = await openaiService.generateResponse(
      conversationHistory,
      SpeechResult
    );

    // Save to conversation history
    conversationHistory.push(
      { role: 'user', content: SpeechResult },
      { role: 'assistant', content: aiResponse }
    );

    await req.db.callSession.update({
      where: { id: sessionId },
      data: { conversationLog: conversationHistory },
    });
  }

  // Generate TwiML response
  const gatherUrl = `${process.env.API_URL}/api/webhooks/twilio/ai/${sessionId}`;
  const twiml = twilioService.generateAITwiML(aiResponse, gatherUrl);

  res.type('text/xml');
  res.send(twiml);
});

// Call status webhook
router.post('/twilio/status', async (req, res) => {
  const { CallSid, CallStatus, CallDuration } = req.body;

  // Update session in database
  await req.db.callSession.updateMany({
    where: { externalId: CallSid },
    data: {
      status: CallStatus.toUpperCase(),
      duration: CallDuration ? parseInt(CallDuration) : null,
      endedAt: CallStatus === 'completed' ? new Date() : null,
    },
  });

  res.sendStatus(200);
});

export default router;
```

---

## Method 3: Use WebRTC for Browser-Based Calling

This allows making calls directly from the browser without backend.

### Step 1: Install Twilio Client SDK

```bash
cd frontend
npm install @twilio/voice-sdk
```

### Step 2: Create Voice Client Component

**File:** `frontend/src/components/VoiceClient.jsx`

```javascript
import { useEffect, useState } from 'react';
import { Device } from '@twilio/voice-sdk';

export function useVoiceClient() {
  const [device, setDevice] = useState(null);
  const [call, setCall] = useState(null);

  useEffect(() => {
    // Get access token from backend
    fetch('http://localhost:3000/api/voice/token')
      .then(res => res.json())
      .then(data => {
        const newDevice = new Device(data.token);
        setDevice(newDevice);
      });
  }, []);

  const makeCall = async (phoneNumber) => {
    if (!device) return;
    const newCall = await device.connect({ params: { To: phoneNumber } });
    setCall(newCall);
  };

  const endCall = () => {
    if (call) call.disconnect();
  };

  return { makeCall, endCall, call };
}
```

---

## Implementation Roadmap

### Phase 1: Basic Manual Dialer (Week 1)
1. ✅ Create DialerPage UI component
2. ✅ Add routing
3. ✅ Connect to existing backend API
4. ✅ Test with mock calls

### Phase 2: Twilio Integration (Week 2)
1. Sign up for Twilio
2. Install Twilio SDK in backend
3. Create twilioService
4. Add webhook handlers
5. Test real phone calls

### Phase 3: AI Voice (Week 3)
1. Sign up for OpenAI
2. Create openaiService
3. Implement speech-to-text
4. Implement text-to-speech
5. Build conversation flow

### Phase 4: Campaign Automation (Week 4)
1. Build campaign scheduler
2. Auto-dial from lead lists
3. Call queue management
4. Analytics dashboard

---

## Quick Start (No Twilio Yet)

If you want to see the UI working NOW without Twilio:

1. Create the `DialerPage.jsx` component above
2. Add route to App.jsx
3. Mock the API calls:

```javascript
const makeCall = async () => {
  // Mock call for testing
  setCurrentCall({ id: '123', status: 'RINGING' });

  setTimeout(() => {
    toast.success('Call connected! (This is a mock call)');
  }, 2000);
};
```

---

## Cost Estimates

**Monthly costs for 1,000 calls:**
- Twilio: ~$50 (calls + phone number)
- OpenAI GPT-4: ~$20 (conversation)
- OpenAI TTS: ~$30 (voice generation)
- **Total: ~$100/month**

**Free tier testing:**
- Twilio: $15 free credit
- OpenAI: $5 free credit
- Total test calls: ~50 calls free

---

## Next Steps

1. **Start with UI:** Create the DialerPage component
2. **Test locally:** Use mock data
3. **Get Twilio account:** Sign up and get phone number
4. **Integrate backend:** Add Twilio service
5. **Add AI:** Integrate OpenAI
6. **Go live:** Start making real calls!

---

**Need help with any specific step? Let me know and I'll create the detailed code for that part!**
