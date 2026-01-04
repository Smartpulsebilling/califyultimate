/**
 * MessagingPage - Google Voice-Style 3-Panel Layout
 * Combines Conversations List, Chat Window, and Dialpad
 */

import React, { useState, useEffect, useRef } from 'react';
import { Device } from '@twilio/voice-sdk';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { numbersAPI, voiceAPI, sessionsAPI } from '../services/api';
import ConversationsList from '../components/messaging/ConversationsList';
import ChatWindow from '../components/messaging/ChatWindow';
import DialpadPanel from '../components/messaging/DialpadPanel';

const MessagingPage = () => {
  const { user } = useAuth();

  // Conversation state
  const [selectedConversation, setSelectedConversation] = useState(null);

  // Phone numbers
  const [availableNumbers, setAvailableNumbers] = useState([]);
  const [selectedFromNumber, setSelectedFromNumber] = useState(null);

  // Twilio Device
  const [device, setDevice] = useState(null);
  const deviceRef = useRef(null); // Ref for cleanup
  const [deviceReady, setDeviceReady] = useState(false);
  const [deviceStatus, setDeviceStatus] = useState('disconnected'); // 'disconnected' | 'connecting' | 'ready' | 'error'
  const [deviceError, setDeviceError] = useState(null);

  // Call state
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null); // For incoming call UI
  const [currentConnection, setCurrentConnection] = useState(null);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);

  // Session tracking
  const [currentSession, setCurrentSession] = useState(null);
  const pollingRef = useRef(null);

  // Load available phone numbers
  useEffect(() => {
    const loadNumbers = async () => {
      try {
        const response = await numbersAPI.getNumbers();
        const numbers = response.data.data || [];
        setAvailableNumbers(numbers.filter(n => n.status === 'ASSIGNED'));

        // Auto-select first SMS-enabled number
        const smsNumber = numbers.find(n => n.smsEnabled && n.status === 'ASSIGNED');
        if (smsNumber) {
          setSelectedFromNumber(smsNumber.phoneNumber);
        }
      } catch (err) {
        console.error('Failed to load phone numbers:', err);
      }
    };

    loadNumbers();
  }, []);

  // Initialize Twilio Device
  useEffect(() => {
    const initTwilioDevice = async () => {
      setDeviceStatus('connecting');
      setDeviceError(null);

      try {
        const response = await voiceAPI.getToken();
        const token = response.data.data?.token || response.data.token;

        if (!token) {
          console.error('No Twilio token received');
          setDeviceStatus('error');
          setDeviceError({ code: 0, message: 'No token received from server' });
          return;
        }

        const newDevice = new Device(token, {
          codecPreferences: ['opus', 'pcmu'],
          edge: 'ashburn',
          enableRingingState: true,
        });

        newDevice.on('registered', () => {
          console.log('Twilio Device registered');
          setDeviceReady(true);
          setDeviceStatus('ready');
          setDeviceError(null);
        });

        newDevice.on('unregistered', () => {
          console.log('Twilio Device unregistered');
          setDeviceReady(false);
          setDeviceStatus('disconnected');
        });

        newDevice.on('error', (error) => {
          console.error('Twilio Device error:', error);
          setDeviceReady(false);
          setDeviceStatus('error');

          // Map Twilio error codes to user-friendly messages
          const errorMessages = {
            20101: 'Twilio Access Token is invalid. Check TWILIO_API_KEY, TWILIO_API_SECRET, and TWILIO_TWIML_APP_SID in backend .env file.',
            31000: 'Network connectivity issue. Check your internet connection.',
            31005: 'Server error - TwiML application not configured correctly in Twilio Console.',
            31100: 'Token generation failed. Please refresh the page.',
            31101: 'Token validation failed. Please log in again.',
            31102: 'Invalid TwiML App configuration. Contact support.',
            31108: 'Webhook URL unreachable. Server may be down.',
            31201: 'Invalid call parameters.',
            31205: 'JWT token expired. Refreshing...',
          };

          const errorCode = error.code || error.causes?.[0]?.code;
          const userMessage = errorMessages[errorCode] || `Call error: ${error.message || 'Unknown error'}`;

          setDeviceError({ code: errorCode, message: userMessage });

          // Show toast with specific error
          toast.error(userMessage);

          console.error(`Twilio Error ${errorCode}: ${userMessage}`);
        });

        newDevice.on('incoming', (call) => {
          console.log('Incoming call from:', call.parameters.From);
          // Show incoming call UI
          setIncomingCall({
            call,
            from: call.parameters.From,
            to: call.parameters.To,
          });
        });

        await newDevice.register();
        setDevice(newDevice);
        deviceRef.current = newDevice; // Store ref for cleanup
      } catch (err) {
        console.error('Failed to initialize Twilio Device:', err);
        setDeviceStatus('error');
        setDeviceError({ code: 0, message: err.message || 'Failed to initialize device' });
      }
    };

    initTwilioDevice();

    return () => {
      // Stop polling on unmount
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      // Destroy Twilio device
      if (deviceRef.current) {
        deviceRef.current.destroy();
        deviceRef.current = null;
      }
    };
  }, []);

  // Poll for call status updates
  const startPolling = (sessionId) => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
    }

    pollingRef.current = setInterval(async () => {
      try {
        const response = await sessionsAPI.getSession(sessionId);
        const session = response.data.data;

        setActiveCall(prev => prev ? {
          ...prev,
          status: session.status,
          duration: session.duration,
        } : null);

        if (['COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY', 'CANCELLED'].includes(session.status)) {
          stopPolling();
          setActiveCall(null);
          setCurrentSession(null);
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 3000);
  };

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  // Handle call initiation
  const handleCall = async (phoneNumberOrContact) => {
    const toNumber = typeof phoneNumberOrContact === 'string'
      ? phoneNumberOrContact
      : phoneNumberOrContact?.phoneNumber;

    if (!toNumber || !selectedFromNumber) {
      console.error('Missing phone number');
      return;
    }

    if (!device || !deviceReady) {
      console.error('Twilio Device not ready');
      return;
    }

    try {
      // Create session in backend
      const sessionResponse = await sessionsAPI.startManualCall({
        toNumber,
        fromNumberId: selectedFromNumber,
      });

      const session = sessionResponse.data.data.session;
      setCurrentSession(session);

      // Set active call state
      setActiveCall({
        id: session.id,
        toNumber,
        fromNumber: selectedFromNumber,
        status: 'INITIATED',
      });

      // Connect browser to Twilio
      const connection = await device.connect({
        params: {
          To: toNumber,
          From: selectedFromNumber,
          CallSid: session.twilioCallSid,
          conferenceName: `conf_${session.id}`,
        },
      });

      setCurrentConnection(connection);

      connection.on('accept', () => {
        setActiveCall(prev => ({ ...prev, status: 'IN_PROGRESS' }));
      });

      connection.on('ringing', () => {
        setActiveCall(prev => ({ ...prev, status: 'RINGING' }));
      });

      connection.on('disconnect', () => {
        setActiveCall(null);
        setCurrentConnection(null);
        stopPolling();
      });

      connection.on('error', (error) => {
        console.error('Call error:', error);
        setActiveCall(null);
        setCurrentConnection(null);
        stopPolling();
      });

      // Start polling for status
      startPolling(session.id);
    } catch (err) {
      console.error('Failed to initiate call:', err);
      setActiveCall(null);
    }
  };

  // Handle end call
  const handleEndCall = async () => {
    try {
      if (currentConnection) {
        currentConnection.disconnect();
      }

      if (currentSession?.id) {
        await sessionsAPI.endSession(currentSession.id, {
          status: 'COMPLETED',
        });
      }
    } catch (err) {
      console.error('Failed to end call:', err);
    } finally {
      setActiveCall(null);
      setCurrentConnection(null);
      setCurrentSession(null);
      stopPolling();
    }
  };

  // Handle mute toggle
  const handleMuteToggle = () => {
    if (currentConnection) {
      currentConnection.mute(!muted);
      setMuted(!muted);
    }
  };

  // Handle speaker toggle
  // Note: Browser speaker/earpiece switching is limited - this toggles visual state
  // Actual audio routing depends on device OS settings and browser capabilities
  const handleSpeakerToggle = () => {
    setSpeaker(!speaker);
  };

  // Handle incoming call accept
  const handleAcceptIncoming = () => {
    if (incomingCall?.call) {
      incomingCall.call.accept();
      setCurrentConnection(incomingCall.call);
      setActiveCall({
        id: 'incoming',
        toNumber: incomingCall.to,
        fromNumber: incomingCall.from,
        status: 'IN_PROGRESS',
        direction: 'INBOUND',
      });
      setIncomingCall(null);

      // Set up disconnect handler
      incomingCall.call.on('disconnect', () => {
        setActiveCall(null);
        setCurrentConnection(null);
      });
    }
  };

  // Handle incoming call reject
  const handleRejectIncoming = () => {
    if (incomingCall?.call) {
      incomingCall.call.reject();
      setIncomingCall(null);
    }
  };

  // Handle conversation selection
  const handleSelectConversation = (conversation) => {
    setSelectedConversation(conversation);
  };

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopPolling();
      if (device) {
        device.destroy();
      }
    };
  }, [device]);

  return (
    <div className="h-screen flex bg-[#0B0F19] relative">
      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-gray-900 rounded-2xl p-8 max-w-sm w-full mx-4 border border-gray-700 shadow-2xl">
            <div className="text-center">
              <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                <svg className="w-10 h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Incoming Call</h3>
              <p className="text-gray-400 text-lg mb-6">{incomingCall.from}</p>
              <div className="flex justify-center gap-6">
                <button
                  onClick={handleRejectIncoming}
                  className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-lg"
                  title="Reject"
                >
                  <svg className="w-8 h-8 rotate-[135deg]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </button>
                <button
                  onClick={handleAcceptIncoming}
                  className="w-16 h-16 rounded-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center transition-colors shadow-lg"
                  title="Accept"
                >
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Left Panel - Conversations List */}
      <ConversationsList
        selectedId={selectedConversation?.id}
        onSelect={handleSelectConversation}
      />

      {/* Center Panel - Chat Window */}
      <ChatWindow
        conversation={selectedConversation}
        onCall={handleCall}
        availableNumbers={availableNumbers}
        selectedFromNumber={selectedFromNumber}
        onFromNumberChange={setSelectedFromNumber}
      />

      {/* Right Panel - Dialpad */}
      <DialpadPanel
        contact={selectedConversation?.contact}
        onCall={handleCall}
        onEndCall={handleEndCall}
        activeCall={activeCall}
        connection={currentConnection}
        availableNumbers={availableNumbers}
        selectedFromNumber={selectedFromNumber}
        onFromNumberChange={setSelectedFromNumber}
        muted={muted}
        onMuteToggle={handleMuteToggle}
        speaker={speaker}
        onSpeakerToggle={handleSpeakerToggle}
        deviceStatus={deviceStatus}
        deviceError={deviceError}
      />
    </div>
  );
};

export default MessagingPage;
