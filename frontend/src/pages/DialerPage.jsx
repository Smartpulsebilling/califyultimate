/**
 * CalifyUltimate - Google Voice Style Dialer
 * 3-Panel Layout: Recent Calls | Call Window | Dialpad
 */

import { useState, useEffect, useRef } from 'react';
import {
  Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX,
  Search, User, Clock, PhoneMissed, PhoneIncoming,
  PhoneOutgoing, MoreVertical, Star, Voicemail,
  MessageSquare, Video, Info, Trash2, Archive,
  ChevronLeft, Settings, Plus, X, UserPlus, Edit2,
  Hash
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Device } from '@twilio/voice-sdk';
import { sessionsAPI, numbersAPI, voiceAPI, contactsAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function DialerPage() {
  const navigate = useNavigate();

  // Call state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [calling, setCalling] = useState(false);
  const [currentCall, setCurrentCall] = useState(null);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);

  // Data state
  const [recentCalls, setRecentCalls] = useState([]);
  const [selectedCall, setSelectedCall] = useState(null);
  const [phoneNumbers, setPhoneNumbers] = useState([]);
  const [selectedFromNumber, setSelectedFromNumber] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // UI state
  const [activeTab, setActiveTab] = useState('calls'); // 'calls', 'contacts', 'voicemail'
  const [showDialpad, setShowDialpad] = useState(true);
  const [showSaveContactModal, setShowSaveContactModal] = useState(false);
  const [saveContactData, setSaveContactData] = useState({ phoneNumber: '', name: '', email: '', notes: '' });
  const [showInCallKeypad, setShowInCallKeypad] = useState(false);
  const [dtmfDigits, setDtmfDigits] = useState(''); // Track DTMF digits pressed during call

  // Twilio Device state
  const [device, setDevice] = useState(null);
  const [deviceReady, setDeviceReady] = useState(false);
  const [activeConnection, setActiveConnection] = useState(null);

  const deviceInitialized = useRef(false);
  const deviceRef = useRef(null);

  // Refs for resource cleanup (fixes call limit issue)
  const connectionRef = useRef(null);
  const durationIntervalRef = useRef(null);
  const statusIntervalRef = useRef(null);
  const audioContextRef = useRef(null);
  const activeOscillatorsRef = useRef([]); // Track active oscillators for cleanup
  const ringbackIntervalRef = useRef(null); // Track ringback tone interval
  const ringbackOscillatorsRef = useRef(null); // Track ringback oscillators for cleanup
  const callInProgressRef = useRef(false); // Prevent double-click on call button

  // State for device initialization errors
  const [deviceError, setDeviceError] = useState(null);

  // Initialize Twilio Device
  useEffect(() => {
    if (deviceInitialized.current) return;

    const initTwilioDevice = async () => {
      try {
        setDeviceError(null);
        const response = await voiceAPI.getToken();
        if (response.data.success) {
          const { token: twilioToken, identity } = response.data.data;

          const twilioDevice = new Device(twilioToken, {
            logLevel: 'warn',
            codecPreferences: ['opus', 'pcmu'],
            // Enable audio features
            allowIncomingWhileBusy: false,
            edge: 'ashburn', // Use closest edge location
          });

          // Set up audio - ensure proper device selection
          twilioDevice.audio.incoming(true); // Enable incoming audio
          twilioDevice.audio.outgoing(true); // Enable outgoing audio

          twilioDevice.on('registered', async () => {
            setDeviceReady(true);
            setDeviceError(null);

            // Log available audio devices for debugging
            try {
              const devices = await navigator.mediaDevices.enumerateDevices();
              const audioInputs = devices.filter(d => d.kind === 'audioinput');
              const audioOutputs = devices.filter(d => d.kind === 'audiooutput');
              console.log('🎤 Audio inputs:', audioInputs.map(d => d.label || d.deviceId));
              console.log('🔊 Audio outputs:', audioOutputs.map(d => d.label || d.deviceId));
            } catch (e) {
              console.log('Could not enumerate audio devices:', e);
            }
          });

          twilioDevice.on('error', (error) => {
            console.error('Twilio Device error:', error);
            setDeviceError(error.message || 'Device error occurred');

            // Handle token expiration - re-initialize device
            if (error.code === 20104) {
              console.log('🔄 Token expired, re-initializing device...');
              deviceInitialized.current = false;
              initTwilioDevice();
              return;
            }

            toast.error(`Phone error: ${error.message || 'Unknown error'}`);
          });

          // Handle token about to expire - refresh proactively
          twilioDevice.on('tokenWillExpire', async () => {
            console.log('🔄 Token expiring soon, refreshing...');
            try {
              const refreshResponse = await voiceAPI.getToken();
              if (refreshResponse.data.success) {
                twilioDevice.updateToken(refreshResponse.data.data.token);
                console.log('✅ Token refreshed successfully');
              }
            } catch (refreshError) {
              console.error('Failed to refresh token:', refreshError);
            }
          });

          await twilioDevice.register();
          setDevice(twilioDevice);
          deviceRef.current = twilioDevice;
          deviceInitialized.current = true;
        } else {
          setDeviceError('Failed to get voice token');
          toast.error('Failed to initialize phone system');
        }
      } catch (error) {
        console.error('Failed to initialize Twilio Device:', error);
        setDeviceError(error.message || 'Failed to initialize phone');
        toast.error('Failed to connect to phone system');
      }
    };

    initTwilioDevice();

    return () => {
      // Comprehensive cleanup on unmount
      // 1. Clear intervals
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
        durationIntervalRef.current = null;
      }
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
        statusIntervalRef.current = null;
      }

      // 2. Clean up connection
      if (connectionRef.current) {
        try {
          connectionRef.current.removeAllListeners();
          connectionRef.current.disconnect();
        } catch (err) {
          console.error('Cleanup disconnect error:', err);
        }
        connectionRef.current = null;
      }

      // 3. Stop any active oscillators
      if (activeOscillatorsRef.current.length > 0) {
        activeOscillatorsRef.current.forEach(({ osc1, osc2, gainNode }) => {
          try {
            osc1.stop(); osc2.stop();
            osc1.disconnect(); osc2.disconnect();
            gainNode.disconnect();
          } catch (e) {
            // Already stopped
          }
        });
        activeOscillatorsRef.current = [];
      }

      // 3b. Stop ringback tone if playing
      if (ringbackIntervalRef.current) {
        clearInterval(ringbackIntervalRef.current);
        ringbackIntervalRef.current = null;
      }
      if (ringbackOscillatorsRef.current) {
        try {
          const { osc1, osc2, gainNode } = ringbackOscillatorsRef.current;
          osc1.stop(); osc2.stop();
          osc1.disconnect(); osc2.disconnect();
          gainNode.disconnect();
        } catch (e) {
          // Already stopped
        }
        ringbackOscillatorsRef.current = null;
      }

      // 4. Close AudioContext
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        try {
          audioContextRef.current.close();
        } catch (err) {
          console.error('AudioContext close error:', err);
        }
        audioContextRef.current = null;
      }

      // 5. Destroy Twilio device
      if (deviceRef.current && deviceInitialized.current) {
        deviceRef.current.destroy();
        deviceRef.current = null;
        deviceInitialized.current = false;
      }
    };
  }, []);

  // Load data with proper error handling
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        // Use Promise.allSettled to handle partial failures gracefully
        const results = await Promise.allSettled([
          loadPhoneNumbers(),
          loadRecentCalls(),
          loadContacts()
        ]);

        // Check for any rejected promises and log them
        results.forEach((result, index) => {
          if (result.status === 'rejected') {
            const names = ['phone numbers', 'recent calls', 'contacts'];
            console.error(`Failed to load ${names[index]}:`, result.reason);
          }
        });
      } catch (error) {
        console.error('Failed to initialize data:', error);
        toast.error('Failed to load some data');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const loadPhoneNumbers = async () => {
    try {
      const response = await numbersAPI.getNumbers();
      if (response.data.success) {
        const nums = response.data.data?.phoneNumbers || [];
        setPhoneNumbers(nums);
        if (nums.length > 0) setSelectedFromNumber(nums[0].id);
      }
    } catch (error) {
      console.error('Failed to load phone numbers:', error);
    }
  };

  const loadRecentCalls = async () => {
    try {
      const response = await sessionsAPI.getSessions({ limit: 50 });
      if (response.data.success) {
        setRecentCalls(response.data.data?.sessions || []);
      }
    } catch (error) {
      console.error('Failed to load recent calls:', error);
    }
  };

  const loadContacts = async () => {
    try {
      const response = await contactsAPI.getAll();
      if (response.data.success) {
        setContacts(response.data.data?.contacts || response.data.data || []);
      }
    } catch (error) {
      console.error('Failed to load contacts:', error);
    }
  };

  // Save contact
  const openSaveContactModal = (phoneNum) => {
    setSaveContactData({
      phoneNumber: phoneNum || '',
      name: '',
      email: '',
      notes: ''
    });
    setShowSaveContactModal(true);
  };

  const saveContact = async () => {
    if (!saveContactData.phoneNumber) {
      toast.error('Phone number is required');
      return;
    }

    try {
      const response = await contactsAPI.create({
        phoneNumber: saveContactData.phoneNumber.replace(/\D/g, ''),
        name: saveContactData.name || null,
        email: saveContactData.email || null,
        notes: saveContactData.notes || null
      });

      if (response.data.success) {
        toast.success('Contact saved successfully!');
        setShowSaveContactModal(false);
        setSaveContactData({ phoneNumber: '', name: '', email: '', notes: '' });
        loadContacts(); // Refresh contacts list
      } else {
        toast.error(response.data.message || 'Failed to save contact');
      }
    } catch (error) {
      console.error('Save contact error:', error);
      if (error.response?.status === 409) {
        toast.error('Contact with this number already exists');
      } else {
        toast.error(error.response?.data?.message || 'Failed to save contact');
      }
    }
  };

  // Phone number formatting
  const formatPhoneNumber = (value) => {
    const phone = value.replace(/\D/g, '');
    if (phone.length <= 3) return phone;
    if (phone.length <= 6) return `(${phone.slice(0, 3)}) ${phone.slice(3)}`;
    return `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6, 10)}`;
  };

  const handleNumberInput = (digit) => {
    if (phoneNumber.replace(/\D/g, '').length < 15) {
      setPhoneNumber(prev => prev + digit);
    }
  };

  const handleBackspace = () => {
    setPhoneNumber(prev => prev.slice(0, -1));
  };

  // Get or create shared AudioContext (prevents resource leak)
  const getAudioContext = async () => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browser autoplay policy) - MUST await this
    if (audioContextRef.current.state === 'suspended') {
      try {
        await audioContextRef.current.resume();
        console.log('🔊 AudioContext resumed');
      } catch (e) {
        console.error('Failed to resume AudioContext:', e);
      }
    }
    return audioContextRef.current;
  };

  // Sync version for immediate use (attempts resume but doesn't wait)
  const getAudioContextSync = () => {
    if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Attempt resume but don't block
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume().catch(() => {});
    }
    return audioContextRef.current;
  };

  // DTMF tone playback for local audio feedback
  const playDTMFTone = (digit) => {
    try {
      const audioContext = getAudioContextSync();
      const frequencies = {
        '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
        '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
        '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
        '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
      };
      const freqPair = frequencies[digit];
      if (!freqPair) return;

      const gainNode = audioContext.createGain();
      gainNode.connect(audioContext.destination);
      gainNode.gain.value = 0.1;

      const osc1 = audioContext.createOscillator();
      const osc2 = audioContext.createOscillator();
      osc1.frequency.value = freqPair[0];
      osc2.frequency.value = freqPair[1];
      osc1.connect(gainNode);
      osc2.connect(gainNode);
      osc1.start();
      osc2.start();

      // Track oscillators for cleanup on unmount
      const oscEntry = { osc1, osc2, gainNode };
      activeOscillatorsRef.current.push(oscEntry);

      setTimeout(() => {
        try {
          osc1.stop(); osc2.stop();
          osc1.disconnect(); osc2.disconnect();
          gainNode.disconnect();
        } catch (e) {
          // Oscillator may already be stopped/disconnected
        }
        // Remove from tracking array
        activeOscillatorsRef.current = activeOscillatorsRef.current.filter(o => o !== oscEntry);
      }, 100);
    } catch (error) {
      console.error('DTMF tone error:', error);
    }
  };

  // Ringback tone for outgoing calls (US standard: 440Hz + 480Hz, 2s on, 4s off)
  const startRingbackTone = async () => {
    if (ringbackIntervalRef.current) return; // Already playing

    try {
      // CRITICAL: Await AudioContext resume to ensure audio can play
      const audioContext = await getAudioContext();

      console.log('🔊 Starting ringback tone, AudioContext state:', audioContext.state);

      const playRingCycle = () => {
        // Check if we should still be playing
        if (!ringbackIntervalRef.current && ringbackOscillatorsRef.current === null) {
          // Interval was cleared, don't play
          return;
        }

        try {
          // US ringback: 440Hz + 480Hz dual tone
          const osc1 = audioContext.createOscillator();
          const osc2 = audioContext.createOscillator();
          const gainNode = audioContext.createGain();

          osc1.frequency.value = 440;
          osc2.frequency.value = 480;
          gainNode.gain.value = 0.15; // Slightly louder for better audibility

          osc1.connect(gainNode);
          osc2.connect(gainNode);
          gainNode.connect(audioContext.destination);

          osc1.start();
          osc2.start();

          ringbackOscillatorsRef.current = { osc1, osc2, gainNode };
          console.log('🔔 Ringback cycle playing');

          // Stop after 2 seconds (ring duration)
          setTimeout(() => {
            try {
              osc1.stop(); osc2.stop();
              osc1.disconnect(); osc2.disconnect();
              gainNode.disconnect();
            } catch (e) {
              // Oscillator may already be stopped
            }
            // Only clear if this was the current oscillator set
            if (ringbackOscillatorsRef.current?.osc1 === osc1) {
              ringbackOscillatorsRef.current = null;
            }
          }, 2000);
        } catch (oscError) {
          console.error('Failed to create ringback oscillators:', oscError);
        }
      };

      // Mark as active before first play
      ringbackIntervalRef.current = 'starting'; // Temporary marker

      // Play immediately
      playRingCycle();

      // Then repeat every 6 seconds (2s on, 4s off)
      ringbackIntervalRef.current = setInterval(playRingCycle, 6000);
    } catch (error) {
      console.error('Failed to start ringback tone:', error);
    }
  };

  const stopRingbackTone = () => {
    // Clear the interval
    if (ringbackIntervalRef.current) {
      clearInterval(ringbackIntervalRef.current);
      ringbackIntervalRef.current = null;
    }
    // Stop any currently playing oscillators
    if (ringbackOscillatorsRef.current) {
      try {
        const { osc1, osc2, gainNode } = ringbackOscillatorsRef.current;
        osc1.stop(); osc2.stop();
        osc1.disconnect(); osc2.disconnect();
        gainNode.disconnect();
      } catch (e) {
        // Oscillators may already be stopped
      }
      ringbackOscillatorsRef.current = null;
    }
  };

  // Send DTMF digit during active call
  const sendDTMF = (digit) => {
    if (activeConnection && typeof activeConnection.sendDigits === 'function') {
      try {
        // Send DTMF via Twilio (RFC 2833 format)
        activeConnection.sendDigits(digit);

        // Play local audio feedback
        playDTMFTone(digit);

        // Update displayed digits (show on screen)
        setDtmfDigits(prev => {
          const newDigits = prev + digit;
          // Keep only last 20 digits for display
          return newDigits.slice(-20);
        });

        console.log(`📞 DTMF sent: ${digit}`);
        toast.success(`Sent: ${digit}`, { duration: 500, icon: '📱' });
      } catch (error) {
        console.error('Failed to send DTMF:', error);
        toast.error('Failed to send keypad tone');
      }
    } else {
      console.warn('No active connection to send DTMF');
      toast.error('No active call to send digits');
    }
  };

  // Force cleanup any existing calls on the device
  const forceCleanupExistingCalls = () => {
    // Disconnect any existing connection ref
    if (connectionRef.current) {
      try {
        connectionRef.current.removeAllListeners();
        connectionRef.current.disconnect();
        console.log('🧹 Cleaned up connectionRef');
      } catch (e) {
        console.log('connectionRef cleanup error:', e);
      }
      connectionRef.current = null;
    }

    // CRITICAL: Use disconnectAll() to disconnect ALL calls on the Device
    // This is the correct method for Twilio Voice SDK 2.x
    if (deviceRef.current) {
      try {
        deviceRef.current.disconnectAll();
        console.log('🧹 Called device.disconnectAll()');
      } catch (e) {
        console.log('Device disconnectAll error:', e);
      }
    }

    // Reset state
    setActiveConnection(null);
    callInProgressRef.current = false;
  };

  // Make call
  const makeCall = async (numberToCall = null) => {
    const targetNumber = numberToCall || phoneNumber;
    const cleanNumber = targetNumber.replace(/\D/g, '');

    if (cleanNumber.length < 10) {
      toast.error('Please enter a valid phone number');
      return;
    }

    // CRITICAL: Prevent double-click / multiple call attempts
    if (callInProgressRef.current) {
      console.log('⚠️ Call already in progress, ignoring duplicate click');
      return;
    }

    // Force cleanup any stale calls before starting new one
    forceCleanupExistingCalls();

    // Lock immediately to prevent double-clicks
    callInProgressRef.current = true;

    // Pre-initialize AudioContext on user interaction (fixes autoplay policy)
    try {
      await getAudioContext();
    } catch (e) {
      console.log('AudioContext pre-init:', e);
    }

    // Prevent duplicate calls - clear any existing intervals first (race condition fix)
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (statusIntervalRef.current) {
      clearInterval(statusIntervalRef.current);
      statusIntervalRef.current = null;
    }

    setCalling(true);

    try {
      const response = await sessionsAPI.startManualCall({
        toNumber: cleanNumber.startsWith('1') ? `+${cleanNumber}` : `+1${cleanNumber}`,
        fromNumberId: selectedFromNumber || null,
        notes: 'Call from Google Voice-style dialer'
      });

      if (response.data.success) {
        const callSession = response.data.data.session;

        // Connect browser to conference
        if (device && deviceReady) {
          try {
            const connection = await device.connect({
              params: {
                To: callSession.toNumber,
                From: callSession.fromNumber,
                CallSid: callSession.twilioCallSid,
                // CRITICAL: Use session.id for conference name to match webhook
                // This ensures browser and destination phone join the SAME conference
                conferenceName: `conf_${callSession.id}`,
              },
            });

            // Store connection ref for cleanup
            connectionRef.current = connection;
            setActiveConnection(connection);

            // Helper to clean up intervals
            const cleanupIntervals = () => {
              if (durationIntervalRef.current) {
                clearInterval(durationIntervalRef.current);
                durationIntervalRef.current = null;
              }
              if (statusIntervalRef.current) {
                clearInterval(statusIntervalRef.current);
                statusIntervalRef.current = null;
              }
            };

            // Add connection event listeners
            connection.on('accept', () => {
              console.log('✅ Call accepted');
              stopRingbackTone(); // Stop ringback when call is answered
            });

            connection.on('ringing', () => {
              console.log('📞 Call ringing');
              startRingbackTone(); // Start ringback tone when ringing
            });

            connection.on('disconnect', () => {
              console.log('📞 Call disconnected');
              stopRingbackTone(); // Stop ringback on disconnect
              // Clean up intervals BEFORE clearing state
              cleanupIntervals();
              // Clean up connection ref
              connectionRef.current = null;
              callInProgressRef.current = false; // Reset call lock
              setActiveConnection(null);
              setCalling(false);
              setCurrentCall(null);
              setDtmfDigits('');
              setShowInCallKeypad(false);
            });

            connection.on('error', (error) => {
              console.error('❌ Call connection error:', error);
              stopRingbackTone(); // Stop ringback on error
              toast.error(`Call failed: ${error.message}`);
              // Clean up intervals and connection
              cleanupIntervals();
              connectionRef.current = null;
              callInProgressRef.current = false; // Reset call lock
              setActiveConnection(null);
              setCalling(false);
              setCurrentCall(null);
            });
          } catch (err) {
            console.error('Failed to connect device:', err);
            toast.error(`Failed to connect: ${err.message}`);
            callInProgressRef.current = false; // Reset call lock
            setCalling(false);
          }
        }

        setCurrentCall({
          ...callSession,
          duration: 0,
          status: 'RINGING',
          displayNumber: targetNumber
        });

        // Duration tracker - store in ref for cleanup
        let duration = 0;
        durationIntervalRef.current = setInterval(() => {
          duration++;
          setCurrentCall(prev => prev ? { ...prev, duration } : null);
        }, 1000);

        // Status polling - store in ref for cleanup (5s interval to avoid rate limiting)
        statusIntervalRef.current = setInterval(async () => {
          try {
            const statusRes = await sessionsAPI.getSession(callSession.id);
            if (statusRes.data.success) {
              const updated = statusRes.data.data.session;
              setCurrentCall(prev => prev ? { ...prev, status: updated.status } : null);

              if (['COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY'].includes(updated.status)) {
                // Clean up intervals
                if (durationIntervalRef.current) {
                  clearInterval(durationIntervalRef.current);
                  durationIntervalRef.current = null;
                }
                if (statusIntervalRef.current) {
                  clearInterval(statusIntervalRef.current);
                  statusIntervalRef.current = null;
                }
                callInProgressRef.current = false; // Reset call lock
                setCalling(false);
                // Disconnect if still connected
                if (connectionRef.current) {
                  connectionRef.current.disconnect();
                }
              }
            }
          } catch (err) {
            console.error('Status poll error:', err);
            // On rate limit error (429), don't spam - the interval will retry
          }
        }, 5000);

        toast.success('Call initiated');
      }
    } catch (error) {
      console.error('Call error:', error);
      toast.error(error.response?.data?.error || 'Failed to make call');
      callInProgressRef.current = false; // Reset call lock
      setCalling(false);
    }
  };

  const endCall = async () => {
    if (!currentCall) return;

    // Stop ringback tone if playing
    stopRingbackTone();

    // Clean up intervals FIRST using refs
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (statusIntervalRef.current) {
      clearInterval(statusIntervalRef.current);
      statusIntervalRef.current = null;
    }

    // Force cleanup ALL calls on device (not just connectionRef)
    forceCleanupExistingCalls();

    try {
      await sessionsAPI.endSession(currentCall.id, {
        endedBy: 'USER',
        duration: currentCall.duration || 0
      });
      toast.success('Call ended');
    } catch (error) {
      console.error('End call error:', error);
    }

    setCurrentCall(null);
    setCalling(false);
    callInProgressRef.current = false; // Reset call lock
    setPhoneNumber('');
    setDtmfDigits(''); // Clear DTMF digits when call ends
    setShowInCallKeypad(false); // Hide keypad when call ends
    loadRecentCalls();
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTime = (date) => {
    const d = new Date(date);
    const now = new Date();
    const diff = now - d;

    if (diff < 86400000) { // Today
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diff < 172800000) { // Yesterday
      return 'Yesterday';
    } else {
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const getContactName = (phoneNum) => {
    const contact = contacts.find(c => c.phoneNumber === phoneNum || c.phoneNumber === phoneNum.replace('+1', ''));
    return contact?.name || null;
  };

  const getCallIcon = (call) => {
    if (call.status === 'COMPLETED') {
      return call.direction === 'INBOUND'
        ? <PhoneIncoming className="w-4 h-4 text-green-400" />
        : <PhoneOutgoing className="w-4 h-4 text-green-400" />;
    }
    return <PhoneMissed className="w-4 h-4 text-red-400" />;
  };

  // Filter calls based on search
  const filteredCalls = recentCalls.filter(call => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const name = getContactName(call.toNumber);
    return call.toNumber.includes(query) || (name && name.toLowerCase().includes(query));
  });

  if (loading) {
    return (
      <div className="h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#0a0a0a] flex overflow-hidden">

      {/* Left Panel - Call History */}
      <div className="w-80 bg-[#121212] border-r border-gray-800 flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-semibold text-white">Phone</h1>
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-gray-800 rounded-full transition-colors"
            >
              <Settings className="w-5 h-5 text-gray-400" />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search calls and contacts"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#1e1e1e] text-white pl-10 pr-4 py-2.5 rounded-full text-sm outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-800">
          {[
            { id: 'calls', label: 'Calls', icon: Phone },
            { id: 'contacts', label: 'Contacts', icon: User },
            { id: 'voicemail', label: 'Voicemail', icon: Voicemail }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Call List */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'calls' && (
            <>
              {filteredCalls.length > 0 ? (
                filteredCalls.map(call => {
                  const contactName = getContactName(call.toNumber);
                  const isSelected = selectedCall?.id === call.id;

                  return (
                    <div
                      key={call.id}
                      onClick={() => setSelectedCall(call)}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-500/10' : 'hover:bg-[#1e1e1e]'
                      }`}
                    >
                      {/* Avatar */}
                      <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                        {contactName ? (
                          <span className="text-white font-medium">
                            {contactName.charAt(0).toUpperCase()}
                          </span>
                        ) : (
                          <User className="w-5 h-5 text-gray-400" />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {getCallIcon(call)}
                          <span className={`font-medium truncate ${
                            call.status === 'COMPLETED' ? 'text-white' : 'text-red-400'
                          }`}>
                            {contactName || call.toNumber}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 truncate">
                          {call.type} • {call.duration ? `${call.duration}s` : 'No answer'}
                        </p>
                      </div>

                      {/* Time */}
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        {formatTime(call.createdAt)}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-gray-500">
                  <Phone className="w-12 h-12 mb-2 opacity-50" />
                  <p>No calls yet</p>
                </div>
              )}
            </>
          )}

          {activeTab === 'contacts' && (
            <>
              {contacts.length > 0 ? (
                contacts.map(contact => (
                  <div
                    key={contact.id}
                    onClick={() => {
                      setPhoneNumber(contact.phoneNumber);
                      setShowDialpad(true);
                    }}
                    className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[#1e1e1e] transition-colors"
                  >
                    <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <span className="text-blue-400 font-medium">
                        {contact.name?.charAt(0).toUpperCase() || '?'}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-white font-medium">{contact.name || 'Unknown'}</p>
                      <p className="text-xs text-gray-500">{contact.phoneNumber}</p>
                    </div>
                    {contact.favorite && <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />}
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-gray-500">
                  <User className="w-12 h-12 mb-2 opacity-50" />
                  <p>No contacts</p>
                  <button
                    onClick={() => navigate('/messaging')}
                    className="mt-2 text-blue-400 text-sm hover:underline"
                  >
                    Add contacts
                  </button>
                </div>
              )}
            </>
          )}

          {activeTab === 'voicemail' && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <Voicemail className="w-12 h-12 mb-2 opacity-50" />
              <p>No voicemails</p>
            </div>
          )}
        </div>
      </div>

      {/* Center Panel - Call Details / Active Call */}
      <div className="flex-1 flex flex-col bg-[#0a0a0a]">
        {currentCall ? (
          /* Active Call UI */
          <div className="flex-1 flex flex-col items-center justify-center">
            {/* Caller Avatar */}
            <div className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mb-6 animate-pulse">
              <User className="w-16 h-16 text-white" />
            </div>

            {/* Number/Name */}
            <h2 className="text-3xl font-semibold text-white mb-2">
              {getContactName(currentCall.displayNumber) || currentCall.displayNumber}
            </h2>

            {/* Status */}
            <p className="text-gray-400 mb-2">
              {currentCall.status === 'RINGING' ? 'Calling...' :
               currentCall.status === 'IN_PROGRESS' ? 'Connected' : currentCall.status}
            </p>

            {/* Duration */}
            <p className="text-2xl font-mono text-blue-400 mb-8">
              {formatDuration(currentCall.duration || 0)}
            </p>

            {/* Call Controls */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => {
                  if (activeConnection) activeConnection.mute(!muted);
                  setMuted(!muted);
                }}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  muted ? 'bg-red-500' : 'bg-gray-700 hover:bg-gray-600'
                }`}
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <MicOff className="w-6 h-6 text-white" /> : <Mic className="w-6 h-6 text-white" />}
              </button>

              <button
                onClick={() => setShowInCallKeypad(!showInCallKeypad)}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  showInCallKeypad ? 'bg-blue-500' : 'bg-gray-700 hover:bg-gray-600'
                }`}
                title="Keypad (for IVR/extensions)"
              >
                <Hash className="w-6 h-6 text-white" />
              </button>

              <button
                onClick={endCall}
                className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center transition-colors"
                title="End call"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>

              <button
                onClick={() => setSpeaker(!speaker)}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  speaker ? 'bg-blue-500' : 'bg-gray-700 hover:bg-gray-600'
                }`}
                title={speaker ? 'Speaker on' : 'Speaker off'}
              >
                {speaker ? <Volume2 className="w-6 h-6 text-white" /> : <VolumeX className="w-6 h-6 text-white" />}
              </button>
            </div>

            {/* In-Call Keypad for DTMF (IVR navigation) */}
            {showInCallKeypad && (
              <div className="mt-8">
                {/* DTMF Digits Display */}
                <div className="mb-4 text-center">
                  <div className="inline-block bg-[#1a1a1a] border border-gray-700 rounded-lg px-6 py-3 min-w-[200px]">
                    <p className="text-xs text-gray-500 mb-1">Digits Sent:</p>
                    <p className="text-2xl font-mono text-green-400 tracking-wider min-h-[32px]">
                      {dtmfDigits || '—'}
                    </p>
                  </div>
                  {dtmfDigits && (
                    <button
                      onClick={() => setDtmfDigits('')}
                      className="ml-2 text-xs text-gray-500 hover:text-gray-300"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-gray-500 text-sm text-center mb-4">Press keys to navigate IVR menus</p>
                <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
                  {[
                    { num: '1', sub: '' }, { num: '2', sub: 'ABC' }, { num: '3', sub: 'DEF' },
                    { num: '4', sub: 'GHI' }, { num: '5', sub: 'JKL' }, { num: '6', sub: 'MNO' },
                    { num: '7', sub: 'PQRS' }, { num: '8', sub: 'TUV' }, { num: '9', sub: 'WXYZ' },
                    { num: '*', sub: '' }, { num: '0', sub: '+' }, { num: '#', sub: '' },
                  ].map(({ num, sub }) => (
                    <button
                      key={num}
                      onClick={() => sendDTMF(num)}
                      className="h-14 w-14 rounded-full bg-[#1e1e1e] hover:bg-[#2a2a2a] active:bg-blue-500 transition-colors flex flex-col items-center justify-center mx-auto"
                    >
                      <span className="text-xl text-white font-light">{num}</span>
                      {sub && <span className="text-[8px] text-gray-500">{sub}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : selectedCall ? (
          /* Selected Call Details */
          <div className="flex-1 flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gray-700 flex items-center justify-center">
                  <User className="w-6 h-6 text-gray-400" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {getContactName(selectedCall.toNumber) || selectedCall.toNumber}
                  </h2>
                  <p className="text-sm text-gray-400">{selectedCall.toNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => makeCall(selectedCall.toNumber)}
                  className="p-2 bg-blue-500 hover:bg-blue-600 rounded-full transition-colors"
                >
                  <Phone className="w-5 h-5 text-white" />
                </button>
                <button className="p-2 hover:bg-gray-800 rounded-full transition-colors">
                  <MessageSquare className="w-5 h-5 text-gray-400" />
                </button>
                <button className="p-2 hover:bg-gray-800 rounded-full transition-colors">
                  <MoreVertical className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>

            {/* Call Info */}
            <div className="flex-1 p-6">
              <div className="bg-[#121212] rounded-xl p-4 mb-4">
                <div className="flex items-center gap-3 mb-3">
                  {getCallIcon(selectedCall)}
                  <span className="text-white font-medium">
                    {selectedCall.type} call
                  </span>
                  <span className="text-gray-500 text-sm">
                    {new Date(selectedCall.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Duration</p>
                    <p className="text-white">{selectedCall.duration ? `${selectedCall.duration} seconds` : 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Status</p>
                    <p className={selectedCall.status === 'COMPLETED' ? 'text-green-400' : 'text-red-400'}>
                      {selectedCall.status}
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-3 mb-3">
                <button
                  onClick={() => makeCall(selectedCall.toNumber)}
                  className="flex-1 py-3 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4" />
                  Call Back
                </button>
                <button className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-lg text-white font-medium transition-colors flex items-center justify-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Send Message
                </button>
              </div>

              {/* Save Contact Button - Show only if not already a contact */}
              {!getContactName(selectedCall.toNumber) && (
                <button
                  onClick={() => openSaveContactModal(selectedCall.toNumber)}
                  className="w-full py-3 bg-green-600 hover:bg-green-700 rounded-lg text-white font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Save as Contact
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Empty State */
          <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
            <Phone className="w-16 h-16 mb-4 opacity-30" />
            <p className="text-lg">Select a call to view details</p>
            <p className="text-sm">or use the dialpad to make a call</p>
          </div>
        )}
      </div>

      {/* Right Panel - Dialpad */}
      <div className={`w-80 bg-[#121212] border-l border-gray-800 flex flex-col transition-all ${
        showDialpad ? 'translate-x-0' : 'translate-x-full'
      }`}>
        {/* Header */}
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Dialpad</h2>
            {phoneNumbers.length > 0 && (
              <select
                value={selectedFromNumber || ''}
                onChange={(e) => setSelectedFromNumber(e.target.value)}
                className="bg-[#1e1e1e] text-white text-sm px-3 py-1.5 rounded-lg outline-none"
              >
                {phoneNumbers.map(num => (
                  <option key={num.id} value={num.id}>{num.phoneNumber}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Number Display */}
        <div className="p-4">
          <div className="relative">
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Enter a number"
              className="w-full bg-transparent text-white text-2xl text-center font-light py-4 outline-none"
            />
            {phoneNumber && (
              <button
                onClick={() => setPhoneNumber('')}
                className="absolute right-0 top-1/2 -translate-y-1/2 p-2 hover:bg-gray-800 rounded-full"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            )}
          </div>
        </div>

        {/* Dialpad Grid */}
        <div className="flex-1 px-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { num: '1', sub: '' },
              { num: '2', sub: 'ABC' },
              { num: '3', sub: 'DEF' },
              { num: '4', sub: 'GHI' },
              { num: '5', sub: 'JKL' },
              { num: '6', sub: 'MNO' },
              { num: '7', sub: 'PQRS' },
              { num: '8', sub: 'TUV' },
              { num: '9', sub: 'WXYZ' },
              { num: '*', sub: '' },
              { num: '0', sub: '+' },
              { num: '#', sub: '' },
            ].map(({ num, sub }) => (
              <button
                key={num}
                onClick={() => handleNumberInput(num)}
                disabled={calling}
                className="h-16 rounded-full bg-[#1e1e1e] hover:bg-[#2a2a2a] active:bg-[#333] transition-colors flex flex-col items-center justify-center disabled:opacity-50"
              >
                <span className="text-2xl text-white font-light">{num}</span>
                {sub && <span className="text-[10px] text-gray-500 tracking-widest">{sub}</span>}
              </button>
            ))}
          </div>
        </div>

        {/* Call Button */}
        <div className="p-4 space-y-3">
          {/* Backspace */}
          {phoneNumber && (
            <button
              onClick={handleBackspace}
              className="w-full py-3 text-gray-400 hover:text-white transition-colors flex items-center justify-center gap-2"
            >
              <ChevronLeft className="w-5 h-5" />
              Delete
            </button>
          )}

          {/* Call Button */}
          <button
            onClick={() => makeCall()}
            disabled={calling || phoneNumber.replace(/\D/g, '').length < 10 || !deviceReady}
            className="w-full py-4 bg-green-500 hover:bg-green-600 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-full text-white font-medium transition-colors flex items-center justify-center gap-2"
          >
            <Phone className="w-5 h-5" />
            {!deviceReady ? 'Connecting...' : 'Call'}
          </button>

          {/* Audio Status */}
          {deviceReady && !deviceError && (
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              Audio ready
            </div>
          )}

          {/* Device Error Status */}
          {deviceError && (
            <div className="flex items-center justify-center gap-2 text-xs text-red-400 mt-2">
              <div className="w-2 h-2 bg-red-400 rounded-full" />
              {deviceError}
            </div>
          )}

          {/* Save Contact from Dialpad */}
          {phoneNumber && phoneNumber.replace(/\D/g, '').length >= 10 && !getContactName(phoneNumber) && (
            <button
              onClick={() => openSaveContactModal(phoneNumber)}
              className="w-full py-2 mt-2 text-blue-400 hover:text-blue-300 transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <UserPlus className="w-4 h-4" />
              Save as Contact
            </button>
          )}
        </div>
      </div>

      {/* Save Contact Modal */}
      {showSaveContactModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-[#1e1e1e] rounded-2xl w-full max-w-md mx-4 overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Save Contact</h3>
              <button
                onClick={() => setShowSaveContactModal(false)}
                className="p-2 hover:bg-gray-800 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 space-y-4">
              {/* Phone Number */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Phone Number</label>
                <input
                  type="text"
                  value={saveContactData.phoneNumber}
                  onChange={(e) => setSaveContactData({ ...saveContactData, phoneNumber: e.target.value })}
                  className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="Phone number"
                />
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Name</label>
                <input
                  type="text"
                  value={saveContactData.name}
                  onChange={(e) => setSaveContactData({ ...saveContactData, name: e.target.value })}
                  className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="Contact name"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={saveContactData.email}
                  onChange={(e) => setSaveContactData({ ...saveContactData, email: e.target.value })}
                  className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/50"
                  placeholder="email@example.com"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Notes (Optional)</label>
                <textarea
                  value={saveContactData.notes}
                  onChange={(e) => setSaveContactData({ ...saveContactData, notes: e.target.value })}
                  className="w-full bg-[#121212] text-white px-4 py-3 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/50 resize-none"
                  rows={3}
                  placeholder="Add notes about this contact..."
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-gray-800 flex gap-3">
              <button
                onClick={() => setShowSaveContactModal(false)}
                className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-lg text-white font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveContact}
                className="flex-1 py-3 bg-green-600 hover:bg-green-700 rounded-lg text-white font-medium transition-colors flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Save Contact
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
