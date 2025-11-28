/**
 * MessagingPage - Google Voice-Style 3-Panel Layout
 * Combines Conversations List, Chat Window, and Dialpad
 */

import React, { useState, useEffect, useRef } from 'react';
import { Device } from '@twilio/voice-sdk';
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
  const [deviceReady, setDeviceReady] = useState(false);

  // Call state
  const [activeCall, setActiveCall] = useState(null);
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
      try {
        const response = await voiceAPI.getToken();
        const token = response.data.token;

        if (!token) {
          console.error('No Twilio token received');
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
        });

        newDevice.on('error', (error) => {
          console.error('Twilio Device error:', error);
          setDeviceReady(false);
        });

        newDevice.on('incoming', (call) => {
          console.log('Incoming call from:', call.parameters.From);
          // Handle incoming call
        });

        await newDevice.register();
        setDevice(newDevice);
      } catch (err) {
        console.error('Failed to initialize Twilio Device:', err);
      }
    };

    initTwilioDevice();

    return () => {
      if (device) {
        device.destroy();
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
        fromNumber: selectedFromNumber,
      });

      const session = sessionResponse.data.data;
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
  const handleSpeakerToggle = () => {
    setSpeaker(!speaker);
    // Note: Actual speaker output control depends on browser/device capabilities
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
    <div className="h-screen flex bg-[#0B0F19]">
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
        availableNumbers={availableNumbers}
        selectedFromNumber={selectedFromNumber}
        onFromNumberChange={setSelectedFromNumber}
        muted={muted}
        onMuteToggle={handleMuteToggle}
        speaker={speaker}
        onSpeakerToggle={handleSpeakerToggle}
      />
    </div>
  );
};

export default MessagingPage;
