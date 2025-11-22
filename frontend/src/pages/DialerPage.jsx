/**
 * CalifyUltimate - Dialer Page
 * Manual and AI calling interface
 */

import { useState, useEffect, useRef } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, ArrowLeft, Clipboard, X, Trash2, List, CreditCard, Bot, Sparkles, PhoneMissed, PhoneIncoming, PhoneOutgoing } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Device } from '@twilio/voice-sdk';
import { sessionsAPI, numbersAPI } from '../services/api';
import toast from 'react-hot-toast';
import axios from 'axios';

export default function DialerPage() {
  const navigate = useNavigate();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [calling, setCalling] = useState(false);
  const [currentCall, setCurrentCall] = useState(null);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [callMode, setCallMode] = useState('manual'); // 'manual' or 'ai'
  const [aiScript, setAiScript] = useState('');
  const [recentCalls, setRecentCalls] = useState([]);
  const [phoneNumbers, setPhoneNumbers] = useState([]);
  const [selectedFromNumber, setSelectedFromNumber] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Twilio Device state
  const [device, setDevice] = useState(null);
  const [deviceReady, setDeviceReady] = useState(false);
  const [activeConnection, setActiveConnection] = useState(null);

  // Use refs to prevent double initialization in React StrictMode
  const deviceInitialized = useRef(false);
  const deviceRef = useRef(null);

  // Initialize Twilio Device on component mount
  useEffect(() => {
    // Prevent double initialization in React StrictMode
    if (deviceInitialized.current) {
      console.log('🔄 Twilio Device already initialized, skipping...');
      return;
    }

    const initTwilioDevice = async () => {
      try {
        console.log('🎙️ Initializing Twilio Device...');
        const token = localStorage.getItem('token');
        const response = await axios.get('https://smartpulsebilling.com/api/voice/token', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.data.success) {
          const { token: twilioToken, identity } = response.data.data;
          console.log('✅ Received Twilio access token for identity:', identity);

          const twilioDevice = new Device(twilioToken, {
            logLevel: 'debug',
            codecPreferences: ['opus', 'pcmu'],
          });

          twilioDevice.on('registered', () => {
            console.log('✅ Twilio Device registered and ready');
            setDeviceReady(true);
            toast.success('Audio device ready');
          });

          twilioDevice.on('error', (error) => {
            console.error('❌ Twilio Device error:', error);
            toast.error(`Audio device error: ${error.message}`);
          });

          twilioDevice.on('incoming', (connection) => {
            console.log('📞 Incoming call:', connection.parameters);
          });

          console.log('🔌 Registering Twilio Device...');
          await twilioDevice.register();

          // Store device in both state and ref
          setDevice(twilioDevice);
          deviceRef.current = twilioDevice;
          deviceInitialized.current = true;

          console.log('✅ Twilio Device initialized successfully');
        } else {
          console.error('❌ Failed to get Twilio access token');
          toast.error('Failed to setup audio device');
        }
      } catch (error) {
        console.error('❌ Failed to initialize Twilio Device:', error);
        toast.error('Could not initialize audio device');
      }
    };

    initTwilioDevice();

    // Cleanup function - only destroy if device exists and was initialized
    return () => {
      if (deviceRef.current && deviceInitialized.current) {
        console.log('🧹 Cleaning up Twilio Device...');
        deviceRef.current.destroy();
        deviceRef.current = null;
        deviceInitialized.current = false;
      }
    };
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        setLoading(true);
        await Promise.all([loadPhoneNumbers(), loadRecentCalls()]);
      } catch (err) {
        console.error('Failed to initialize dialer:', err);
        setError('Failed to load dialer data');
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
        const phoneNumbers = response.data.data?.phoneNumbers || [];
        setPhoneNumbers(phoneNumbers);
        if (phoneNumbers.length > 0) {
          setSelectedFromNumber(phoneNumbers[0].id);
        }
      } else {
        setPhoneNumbers([]);
      }
    } catch (error) {
      console.error('Failed to load phone numbers:', error);
      setPhoneNumbers([]);
    }
  };

  const loadRecentCalls = async () => {
    try {
      const response = await sessionsAPI.getSessions({ limit: 5 });
      if (response.data.success) {
        const sessions = response.data.data?.sessions || [];
        setRecentCalls(sessions);
      } else {
        setRecentCalls([]);
      }
    } catch (error) {
      console.error('Failed to load recent calls:', error);
      setRecentCalls([]);
    }
  };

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

  const handleClearNumber = () => {
    setPhoneNumber('');
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.replace(/\D/g, '');

      if (cleaned.length >= 10) {
        setPhoneNumber(formatPhoneNumber(cleaned.slice(0, 10)));
        toast.success('Phone number pasted!');
      } else {
        toast.error('Invalid phone number in clipboard');
      }
    } catch (error) {
      console.error('Clipboard error:', error);
      toast.error('Could not access clipboard. Please check browser permissions.');
    }
  };

  const makeCall = async () => {
    const cleanNumber = phoneNumber.replace(/\D/g, '');

    // Debug: Log initial state
    console.log('🔵 [CALL DEBUG] Starting call process...');
    console.log('🔵 [CALL DEBUG] Phone number:', phoneNumber);
    console.log('🔵 [CALL DEBUG] Clean number:', cleanNumber);
    console.log('🔵 [CALL DEBUG] Call mode:', callMode);
    console.log('🔵 [CALL DEBUG] Selected from number ID:', selectedFromNumber);

    if (cleanNumber.length !== 10) {
      console.error('❌ [CALL DEBUG] Invalid phone number length:', cleanNumber.length);
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }

    setCalling(true);

    try {
      let response;
      const requestPayload = callMode === 'manual'
        ? {
            toNumber: `+1${cleanNumber}`,
            fromNumberId: selectedFromNumber || null,
            notes: 'Manual call from dialer'
          }
        : {
            toNumber: `+1${cleanNumber}`,
            fromNumberId: selectedFromNumber || null,
            aiScript: aiScript,
            skipVoicemail: true
          };

      console.log('🔵 [CALL DEBUG] Request payload:', JSON.stringify(requestPayload, null, 2));

      if (callMode === 'manual') {
        console.log('🔵 [CALL DEBUG] Making manual call API request...');
        response = await sessionsAPI.startManualCall(requestPayload);
      } else {
        if (!aiScript.trim()) {
          console.error('❌ [CALL DEBUG] AI script is empty');
          toast.error('Please enter an AI script');
          setCalling(false);
          return;
        }
        console.log('🔵 [CALL DEBUG] Making AI call API request...');
        response = await sessionsAPI.startAICall(requestPayload);
      }

      console.log('✅ [CALL DEBUG] API Response received:', JSON.stringify(response.data, null, 2));

      if (response.data.success) {
        const callSession = response.data.data.session;
        console.log('✅ [CALL DEBUG] Call session created:', callSession);

        // Connect browser to conference using Twilio Device
        const conferenceName = `call_${callSession.twilioCallSid}`;
        console.log('🎙️ [CALL DEBUG] Joining conference:', conferenceName);

        if (device && deviceReady) {
          try {
            const connection = await device.connect({
              params: { conferenceName }
            });

            console.log('✅ [CALL DEBUG] Browser connected to conference');
            setActiveConnection(connection);

            connection.on('accept', () => {
              console.log('✅ Connection accepted');
            });

            connection.on('disconnect', () => {
              console.log('📞 Connection disconnected');
              setActiveConnection(null);
              setCalling(false);
            });

            connection.on('error', (error) => {
              console.error('❌ Connection error:', error);
              toast.error('Call connection error');
            });
          } catch (deviceError) {
            console.error('❌ [CALL DEBUG] Failed to connect device:', deviceError);
            toast.error('Failed to connect audio');
          }
        } else {
          console.warn('⚠️  Device not ready, audio will not work');
        }

        setCurrentCall({
          ...callSession,
          duration: 0,
          status: 'RINGING'
        });

        const message = response.data.data.message || `${callMode === 'ai' ? 'AI' : 'Manual'} call initiated!`;
        toast.success(message);
        console.log('✅ [CALL DEBUG] Call initiated successfully');

        // Track call duration and poll for real status
        let callDuration = 0;
        const durationInterval = setInterval(() => {
          callDuration++;
          setCurrentCall(prev => {
            if (!prev) {
              clearInterval(durationInterval);
              return null;
            }
            // Only update duration, keep real status from backend
            return { ...prev, duration: callDuration };
          });
        }, 1000);

        // Poll for real call status every 3 seconds
        const statusPollInterval = setInterval(async () => {
          try {
            const statusResponse = await sessionsAPI.getSession(callSession.id);
            if (statusResponse.data.success) {
              const updatedSession = statusResponse.data.data.session;
              setCurrentCall(prev => {
                if (!prev) {
                  clearInterval(statusPollInterval);
                  clearInterval(durationInterval);
                  return null;
                }
                return {
                  ...prev,
                  status: updatedSession.status,
                  disposition: updatedSession.disposition
                };
              });

              // Stop polling if call ended
              if (['COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY'].includes(updatedSession.status)) {
                clearInterval(statusPollInterval);
                clearInterval(durationInterval);
                setCalling(false);

                // Disconnect Twilio Device connection
                if (activeConnection) {
                  activeConnection.disconnect();
                  setActiveConnection(null);
                }
              }
            }
          } catch (error) {
            console.error('❌ [STATUS POLL] Failed to get call status:', error);
          }
        }, 3000);

        // Store interval IDs for cleanup
        setCurrentCall(prev => ({
          ...prev,
          durationIntervalId: durationInterval,
          statusPollIntervalId: statusPollInterval
        }));
      } else {
        console.error('❌ [CALL DEBUG] API returned success=false');
        toast.error('Failed to initiate call');
        setCalling(false);
      }
    } catch (error) {
      console.error('❌ [CALL DEBUG] Call error:', error);
      console.error('❌ [CALL DEBUG] Error response:', error.response?.data);
      console.error('❌ [CALL DEBUG] Error message:', error.message);

      const errorMessage = error.response?.data?.error || error.message || 'Failed to make call';
      toast.error(errorMessage);
      setCalling(false);
    }
  };

  const endCall = async () => {
    if (!currentCall) return;

    // Disconnect Twilio Device connection first
    if (activeConnection) {
      console.log('📞 Disconnecting Twilio Device connection...');
      activeConnection.disconnect();
      setActiveConnection(null);
    }

    // Clear both intervals
    if (currentCall.durationIntervalId) {
      clearInterval(currentCall.durationIntervalId);
    }
    if (currentCall.statusPollIntervalId) {
      clearInterval(currentCall.statusPollIntervalId);
    }
    // Legacy support for old intervalId
    if (currentCall.intervalId) {
      clearInterval(currentCall.intervalId);
    }

    try {
      await sessionsAPI.endSession(currentCall.id, {
        endedBy: 'USER',
        notes: 'Call ended by user',
        duration: currentCall.duration || 0
      });

      toast.success('Call ended');
      setCurrentCall(null);
      setCalling(false);
      setPhoneNumber('');
      loadRecentCalls();
    } catch (error) {
      console.error('End call error:', error);
      toast.error('Failed to end call');
      // Still clear the UI even if API fails
      setCurrentCall(null);
      setCalling(false);
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-400">Loading dialer...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
            <Phone className="w-8 h-8 text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Unable to Load Dialer</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-gradient-primary rounded-lg text-white font-medium shadow-glow hover:shadow-neon-blue transition-all"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-primary">
      {/* Header */}
      <div className="bg-dark-secondary border-b border-gray-700 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-dark-elevated rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-400" />
            </button>
            <div>
              <h1 className="text-2xl font-display font-bold bg-gradient-primary bg-clip-text text-transparent">
                Dialer
              </h1>
              <p className="text-sm text-gray-400">Make manual or AI-powered calls</p>
            </div>
          </div>

          {/* Call Mode Toggle */}
          <div className="flex gap-2 bg-dark-elevated p-1 rounded-lg">
            <button
              onClick={() => setCallMode('manual')}
              className={`px-6 py-2.5 rounded-md transition-all flex items-center gap-2 ${
                callMode === 'manual'
                  ? 'bg-gradient-primary text-white shadow-glow border border-primary-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Phone className="w-4 h-4" />
              Manual
            </button>
            <button
              onClick={() => setCallMode('ai')}
              className={`px-6 py-2.5 rounded-md transition-all flex items-center gap-2 ${
                callMode === 'ai'
                  ? 'bg-gradient-primary text-white shadow-glow border border-primary-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              AI Dialer
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

          {/* Main Dialer */}
          <div className="md:col-span-1 lg:col-span-2">
            <div className="glass-card p-6 sm:p-8">

              {/* Active Call UI */}
              {currentCall ? (
                <div className="text-center">
                  <div className="mb-8">
                    <div className="w-32 h-32 mx-auto mb-6 rounded-full bg-gradient-primary flex items-center justify-center animate-pulse-slow">
                      <Phone className="w-16 h-16 text-white" />
                    </div>
                    <p className="text-3xl font-semibold text-white mb-2">{phoneNumber}</p>
                    <p className="text-gray-400 text-lg mb-1">
                      {currentCall.status === 'RINGING' ? 'Ringing...' : 'Connected'}
                    </p>
                    <p className="text-primary-500 font-mono text-2xl">
                      {formatDuration(currentCall.duration || 0)}
                    </p>
                    {callMode === 'ai' && (
                      <div className="mt-4 px-4 py-2 bg-purple-500/20 border border-purple-500 rounded-lg inline-block">
                        <p className="text-purple-400 text-sm">AI Assistant Active</p>
                      </div>
                    )}
                  </div>

                  {/* Call Controls */}
                  <div className="flex gap-4 justify-center mb-6">
                    <button
                      onClick={() => {
                        if (activeConnection) {
                          activeConnection.mute(!muted);
                          toast.success(muted ? 'Microphone on' : 'Microphone muted');
                        }
                        setMuted(!muted);
                      }}
                      className={`p-5 rounded-full transition-all ${
                        muted ? 'bg-red-500 shadow-glow' : 'bg-gray-600 hover:bg-gray-500'
                      }`}
                      title={muted ? 'Unmute' : 'Mute'}
                    >
                      {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                    </button>

                    <button
                      onClick={() => {
                        setSpeaker(!speaker);
                        if (!speaker) {
                          toast.success('Speaker on');
                        } else {
                          toast.success('Speaker off');
                        }
                      }}
                      className={`p-5 rounded-full transition-all ${
                        speaker ? 'bg-primary-500 shadow-glow' : 'bg-gray-600 hover:bg-gray-500'
                      }`}
                      title={speaker ? 'Speaker On' : 'Speaker Off'}
                    >
                      {speaker ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
                    </button>
                  </div>

                  <button
                    onClick={endCall}
                    className="px-8 py-4 rounded-xl bg-red-500 text-white font-medium hover:bg-red-600 transition-all flex items-center justify-center gap-2 mx-auto shadow-glow-purple"
                  >
                    <PhoneOff className="w-5 h-5" />
                    End Call
                  </button>
                </div>
              ) : (
                <>
                  {/* Phone Number Display */}
                  <div className="mb-8">
                    <input
                      type="text"
                      value={phoneNumber}
                      readOnly
                      placeholder="Enter phone number"
                      className="w-full text-2xl sm:text-3xl lg:text-4xl text-center bg-dark-elevated text-white outline-none font-mono p-4 rounded-lg border-2 border-gray-500 focus:border-primary-500 transition-colors shadow-sm"
                    />
                  </div>

                  {/* Paste Button */}
                  <div className="mb-8">
                    <button
                      onClick={handlePaste}
                      disabled={calling}
                      className="w-full py-3 bg-dark-card hover:bg-primary-500/20 border border-gray-600 hover:border-primary-500 text-white rounded-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Paste phone number from clipboard"
                    >
                      <Clipboard className="w-5 h-5" />
                      <span className="font-medium">Paste Number</span>
                    </button>
                  </div>

                  {/* AI Script Input */}
                  {callMode === 'ai' && (
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        AI Script
                      </label>
                      <textarea
                        value={aiScript}
                        onChange={(e) => setAiScript(e.target.value)}
                        placeholder="Enter what the AI should say... e.g., 'Hi, this is calling from XYZ Company. I wanted to discuss...'"
                        className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-4 outline-none focus:border-primary-500 resize-none"
                        rows="4"
                      />
                    </div>
                  )}

                  {/* Dialpad */}
                  <div className="grid grid-cols-3 gap-4 mb-8">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((digit) => (
                      <button
                        key={digit}
                        onClick={() => handleNumberInput(digit)}
                        disabled={calling}
                        className="h-20 sm:h-18 md:h-20 rounded-xl bg-dark-card hover:bg-primary-500/20 active:bg-primary-500/30 border border-gray-600 hover:border-primary-500 text-white text-2xl font-semibold transition-all hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                      >
                        {digit}
                      </button>
                    ))}
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-3">
                    {/* Delete and Clear Row */}
                    <div className="flex gap-3">
                      <button
                        onClick={handleBackspace}
                        disabled={calling || !phoneNumber}
                        className="flex-1 py-4 rounded-xl bg-gray-600 text-white font-medium hover:bg-gray-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <X className="w-5 h-5" />
                        Delete
                      </button>

                      <button
                        onClick={handleClearNumber}
                        disabled={calling || !phoneNumber}
                        className="flex-1 py-4 rounded-xl bg-red-600 text-white font-medium hover:bg-red-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <Trash2 className="w-5 h-5" />
                        Clear
                      </button>
                    </div>

                    {/* Call Button - Full Width */}
                    <button
                      onClick={makeCall}
                      disabled={calling || phoneNumber.replace(/\D/g, '').length !== 10 || !deviceReady}
                      className="w-full px-8 py-6 rounded-xl bg-gradient-primary text-white text-lg font-semibold shadow-glow hover:shadow-neon-blue transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                    >
                      <Phone className="w-6 h-6" />
                      {!deviceReady ? 'Setting up audio...' : callMode === 'ai' ? 'Start AI Call' : 'Call'}
                    </button>
                  </div>

                  {/* Audio Status Indicator */}
                  {deviceReady && (
                    <div className="mt-4 text-center">
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-green-500/20 border border-green-500 rounded-full">
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                        <p className="text-green-400 text-xs font-medium">Audio Ready</p>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* From Number Selection */}
            {phoneNumbers.length > 0 && (
              <div className="glass-card p-4">
                <h3 className="text-sm font-semibold text-gray-300 mb-3">Calling From</h3>
                <select
                  value={selectedFromNumber || ''}
                  onChange={(e) => setSelectedFromNumber(e.target.value)}
                  className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-3 outline-none focus:border-primary-500"
                >
                  {phoneNumbers.map((num) => (
                    <option key={num.id} value={num.id}>
                      {num.phoneNumber}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Recent Calls */}
            <div className="glass-card p-4">
              <h3 className="text-lg font-semibold text-white mb-4">Recent Calls</h3>
              {recentCalls.length > 0 ? (
                <div className="space-y-3">
                  {recentCalls.map((call) => (
                    <div
                      key={call.id}
                      className="flex items-center gap-3 p-3 bg-dark-elevated rounded-lg hover:bg-dark-card transition-colors"
                    >
                      {/* Status Icon */}
                      <div className="flex-shrink-0">
                        {call.status === 'COMPLETED' ? (
                          <PhoneIncoming className="w-5 h-5 text-green-400" />
                        ) : call.status === 'FAILED' || call.status === 'NO_ANSWER' ? (
                          <PhoneMissed className="w-5 h-5 text-red-400" />
                        ) : (
                          <PhoneOutgoing className="w-5 h-5 text-yellow-400" />
                        )}
                      </div>

                      {/* Call Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium truncate">{call.toNumber}</p>
                        <p className="text-xs text-gray-400">
                          {call.type} • {new Date(call.createdAt).toLocaleDateString()}
                          {call.duration && ` • ${call.duration}s`}
                        </p>
                      </div>

                      {/* Redial Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhoneNumber(formatPhoneNumber(call.toNumber.replace('+1', '')));
                        }}
                        className="flex-shrink-0 p-2 hover:bg-primary-500/20 rounded-lg transition-colors"
                        title="Redial"
                      >
                        <Phone className="w-4 h-4 text-primary-400" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-400 text-center py-6 text-sm">No recent calls</p>
              )}
            </div>

            {/* Quick Actions */}
            <div className="glass-card p-4">
              <h3 className="text-sm font-semibold text-gray-300 mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={() => navigate('/campaigns')}
                  className="w-full text-left px-4 py-3 bg-dark-elevated hover:bg-dark-card rounded-lg text-sm text-white transition-colors flex items-center gap-2"
                >
                  <List className="w-4 h-4" />
                  View Campaigns
                </button>
                <button
                  onClick={() => navigate('/billing')}
                  className="w-full text-left px-4 py-3 bg-dark-elevated hover:bg-dark-card rounded-lg text-sm text-white transition-colors flex items-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  Purchase Phone Number
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
