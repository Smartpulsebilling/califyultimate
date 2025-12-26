/**
 * DialpadPanel Component
 * Right panel with dialpad and call controls
 */

import React, { useState, useEffect, useRef } from 'react';
import ContactAvatar from './ContactAvatar';

// Singleton AudioContext to prevent memory leaks
// Created lazily on first user interaction to comply with browser autoplay policy
let sharedAudioContext = null;
const getAudioContext = () => {
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (browser autoplay policy)
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch((error) => {
      console.error('Failed to resume AudioContext:', error);
    });
  }
  return sharedAudioContext;
};

const DialpadPanel = ({
  contact,
  onCall,
  onEndCall,
  activeCall,
  connection,
  availableNumbers = [],
  selectedFromNumber,
  onFromNumberChange,
  muted,
  onMuteToggle,
  speaker,
  onSpeakerToggle,
  deviceStatus = 'disconnected', // 'disconnected' | 'connecting' | 'ready' | 'error'
  deviceError = null,
}) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [showKeypad, setShowKeypad] = useState(false);
  const durationIntervalRef = useRef(null);

  // Format phone number as user types
  const formatPhoneDisplay = (number) => {
    const cleaned = number.replace(/\D/g, '');
    if (cleaned.length <= 3) return cleaned;
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
    if (cleaned.length <= 10) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    return `+${cleaned.slice(0, 1)} (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7, 11)}`;
  };

  // Handle dialpad button press
  const handleDialpadPress = (digit) => {
    if (activeCall) {
      // Send DTMF to remote party via Twilio connection
      if (connection && typeof connection.sendDigits === 'function') {
        try {
          connection.sendDigits(digit);
        } catch (error) {
          console.error('Failed to send DTMF digit:', error);
        }
      }
    } else {
      setPhoneNumber((prev) => prev + digit);
    }

    // Play local dial tone for user feedback
    playDialTone(digit);
  };

  const playDialTone = (digit) => {
    try {
      // Use shared AudioContext to prevent memory leaks (created on user gesture)
      const audioContext = getAudioContext();

      // DTMF requires two simultaneous frequencies (dual-tone multi-frequency)
      const frequencies = {
        '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
        '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
        '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
        '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
      };

      const freqPair = frequencies[digit];
      if (!freqPair) return;

      // Create gain node for volume control
      const gainNode = audioContext.createGain();
      gainNode.connect(audioContext.destination);
      gainNode.gain.value = 0.1;

      // Create two oscillators for proper DTMF dual-tone
      const oscillator1 = audioContext.createOscillator();
      const oscillator2 = audioContext.createOscillator();

      oscillator1.frequency.value = freqPair[0]; // Low frequency
      oscillator2.frequency.value = freqPair[1]; // High frequency

      oscillator1.connect(gainNode);
      oscillator2.connect(gainNode);

      oscillator1.start();
      oscillator2.start();

      // Stop and cleanup after 100ms
      setTimeout(() => {
        oscillator1.stop();
        oscillator2.stop();
        oscillator1.disconnect();
        oscillator2.disconnect();
        gainNode.disconnect();
      }, 100);
    } catch (error) {
      console.error('Failed to play dial tone:', error);
    }
  };

  const handleBackspace = () => {
    setPhoneNumber((prev) => prev.slice(0, -1));
  };

  const handleCall = () => {
    const numberToCall = contact?.phoneNumber || phoneNumber;
    if (numberToCall && onCall) {
      onCall(numberToCall);
    }
  };

  // Track call duration
  useEffect(() => {
    if (activeCall?.status === 'IN_PROGRESS' || activeCall?.status === 'RINGING') {
      durationIntervalRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    }

    return () => {
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    };
  }, [activeCall?.status]);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const dialpadButtons = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['*', '0', '#'],
  ];

  const dialpadLabels = {
    '2': 'ABC', '3': 'DEF',
    '4': 'GHI', '5': 'JKL', '6': 'MNO',
    '7': 'PQRS', '8': 'TUV', '9': 'WXYZ',
  };

  // Active call view
  if (activeCall) {
    return (
      <div className="w-80 h-full flex flex-col bg-gray-900 border-l border-gray-700">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          {/* Contact info */}
          <ContactAvatar contact={contact || { phoneNumber: activeCall.toNumber }} size="xl" className="mb-4" />
          <h3 className="text-xl font-semibold text-white mb-1">
            {contact?.name || formatPhoneDisplay(activeCall.toNumber)}
          </h3>
          {contact?.name && (
            <p className="text-gray-400 mb-4">{formatPhoneDisplay(activeCall.toNumber)}</p>
          )}

          {/* Call status */}
          <div className="flex items-center gap-2 mb-6">
            {activeCall.status === 'RINGING' ? (
              <>
                <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                <span className="text-yellow-500">Ringing...</span>
              </>
            ) : activeCall.status === 'IN_PROGRESS' ? (
              <>
                <div className="w-2 h-2 bg-green-500 rounded-full" />
                <span className="text-green-500">{formatDuration(callDuration)}</span>
              </>
            ) : (
              <>
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                <span className="text-blue-500">Connecting...</span>
              </>
            )}
          </div>

          {/* Call controls */}
          <div className="flex items-center gap-4 mb-6">
            {/* Mute button */}
            <button
              onClick={onMuteToggle}
              className={`p-4 rounded-full transition-colors ${
                muted
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
              title={muted ? 'Unmute' : 'Mute'}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {muted ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                )}
              </svg>
            </button>

            {/* Keypad toggle */}
            <button
              onClick={() => setShowKeypad(!showKeypad)}
              className={`p-4 rounded-full transition-colors ${
                showKeypad
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
              title="Keypad"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 4a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1H3a1 1 0 01-1-1V4zm5 0a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1H8a1 1 0 01-1-1V4zm5 0a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1h-2a1 1 0 01-1-1V4zM2 9a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1H3a1 1 0 01-1-1V9zm5 0a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1H8a1 1 0 01-1-1V9zm5 0a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 01-1 1h-2a1 1 0 01-1-1V9z" />
              </svg>
            </button>

            {/* Speaker button */}
            <button
              onClick={onSpeakerToggle}
              className={`p-4 rounded-full transition-colors ${
                speaker
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
              title={speaker ? 'Speaker on' : 'Speaker off'}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              </svg>
            </button>
          </div>

          {/* In-call keypad */}
          {showKeypad && (
            <div className="grid grid-cols-3 gap-3 mb-6">
              {dialpadButtons.flat().map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDialpadPress(digit)}
                  className="w-14 h-14 rounded-full bg-gray-700 hover:bg-gray-600 text-white font-semibold text-xl transition-colors"
                >
                  {digit}
                </button>
              ))}
            </div>
          )}

          {/* End call button */}
          <button
            onClick={onEndCall}
            className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg shadow-red-500/25 transition-colors"
            title="End call"
          >
            <svg className="w-8 h-8 rotate-[135deg]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          </button>
        </div>
      </div>
    );
  }

  // Device status indicator component
  const DeviceStatusIndicator = () => {
    const statusConfig = {
      disconnected: {
        color: 'bg-gray-500',
        pulse: false,
        label: 'Disconnected',
        textColor: 'text-gray-400',
      },
      connecting: {
        color: 'bg-yellow-500',
        pulse: true,
        label: 'Connecting...',
        textColor: 'text-yellow-400',
      },
      ready: {
        color: 'bg-green-500',
        pulse: false,
        label: 'Ready',
        textColor: 'text-green-400',
      },
      error: {
        color: 'bg-red-500',
        pulse: true,
        label: deviceError?.code ? `Error ${deviceError.code}` : 'Error',
        textColor: 'text-red-400',
      },
    };

    const config = statusConfig[deviceStatus] || statusConfig.disconnected;

    return (
      <div className="flex items-center gap-2" title={deviceError?.message || config.label}>
        <div className={`w-2 h-2 rounded-full ${config.color} ${config.pulse ? 'animate-pulse' : ''}`} />
        <span className={`text-xs ${config.textColor}`}>{config.label}</span>
      </div>
    );
  };

  // Default dialpad view
  return (
    <div className="w-80 h-full flex flex-col bg-gray-900 border-l border-gray-700">
      {/* Header with device status */}
      <div className="p-4 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white font-orbitron">Dialpad</h2>
          <DeviceStatusIndicator />
        </div>
        {/* Show error message if device has error */}
        {deviceStatus === 'error' && deviceError?.message && (
          <p className="mt-2 text-xs text-red-400 bg-red-500/10 px-2 py-1 rounded">
            {deviceError.message}
          </p>
        )}
      </div>

      {/* Contact card or phone input */}
      <div className="p-4 border-b border-gray-700">
        {contact ? (
          <div className="flex items-center gap-3 p-3 bg-gray-800 rounded-xl border border-gray-600">
            <ContactAvatar contact={contact} size="lg" />
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-white truncate">
                {contact.name || formatPhoneDisplay(contact.phoneNumber)}
              </h3>
              {contact.name && (
                <p className="text-sm text-gray-400">{formatPhoneDisplay(contact.phoneNumber)}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-4">
            <input
              type="tel"
              value={formatPhoneDisplay(phoneNumber)}
              readOnly
              placeholder="Enter number"
              className="w-full text-2xl font-light text-white bg-transparent text-center focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* From number selector */}
      {availableNumbers.length > 0 && (
        <div className="px-4 py-3 border-b border-gray-700">
          <label className="text-xs text-gray-500 mb-1 block">Call from:</label>
          <select
            value={selectedFromNumber || ''}
            onChange={(e) => onFromNumberChange?.(e.target.value)}
            className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select number...</option>
            {availableNumbers.map((num) => (
              <option key={num.id} value={num.phoneNumber}>
                {formatPhoneDisplay(num.phoneNumber)}
                {num.friendlyName && ` - ${num.friendlyName}`}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Dialpad grid */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="grid grid-cols-3 gap-4">
          {dialpadButtons.map((row, rowIndex) => (
            <React.Fragment key={rowIndex}>
              {row.map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDialpadPress(digit)}
                  className="w-16 h-16 rounded-full bg-gray-800 hover:bg-gray-700 active:bg-gray-600 text-white flex flex-col items-center justify-center transition-colors"
                >
                  <span className="text-2xl font-medium">{digit}</span>
                  {dialpadLabels[digit] && (
                    <span className="text-[10px] text-gray-500 tracking-wider">{dialpadLabels[digit]}</span>
                  )}
                </button>
              ))}
            </React.Fragment>
          ))}
        </div>

        {/* Action row */}
        <div className="flex items-center gap-8 mt-6">
          {/* Backspace */}
          <button
            onClick={handleBackspace}
            disabled={!phoneNumber && !contact}
            className="p-3 text-gray-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M3 12l6.414 6.414a2 2 0 001.414.586H19a2 2 0 002-2V7a2 2 0 00-2-2h-8.172a2 2 0 00-1.414.586L3 12z" />
            </svg>
          </button>

          {/* Call button */}
          <button
            onClick={handleCall}
            disabled={(!phoneNumber && !contact) || !selectedFromNumber}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 ${
              (phoneNumber || contact) && selectedFromNumber
                ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/25 hover:opacity-90'
                : 'bg-gray-700 text-gray-500 cursor-not-allowed'
            }`}
            title="Start call"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          </button>

          {/* Spacer */}
          <div className="w-6" />
        </div>
      </div>
    </div>
  );
};

export default DialpadPanel;
