/**
 * ChatWindow Component
 * Center panel showing chat history with unified timeline
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { conversationsAPI, messagesAPI } from '../../services/api';
import ContactAvatar from './ContactAvatar';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';

const ChatWindow = ({
  conversation,
  onCall,
  availableNumbers = [],
  selectedFromNumber,
  onFromNumberChange,
}) => {
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load conversation timeline
  const loadTimeline = useCallback(async () => {
    if (!conversation?.id) return;

    try {
      setLoading(true);
      setError(null);

      const response = await conversationsAPI.getById(conversation.id);
      const data = response.data.data;

      setTimeline(data.timeline || []);

      // Mark as read
      if (data.unreadCount > 0) {
        await conversationsAPI.markAsRead(conversation.id);
      }
    } catch (err) {
      console.error('Failed to load timeline:', err);
      setError('Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [conversation?.id]);

  useEffect(() => {
    loadTimeline();

    // Poll for new messages every 3 seconds
    const interval = setInterval(loadTimeline, 3000);
    return () => clearInterval(interval);
  }, [loadTimeline]);

  useEffect(() => {
    scrollToBottom();
  }, [timeline, scrollToBottom]);

  const handleSendMessage = async (body) => {
    if (!conversation?.contact?.phoneNumber || !selectedFromNumber) {
      setError('Please select a phone number to send from');
      return;
    }

    try {
      await messagesAPI.send({
        conversationId: conversation.id,
        to: conversation.contact.phoneNumber,
        from: selectedFromNumber,
        body,
      });

      // Reload timeline to show new message
      await loadTimeline();
    } catch (err) {
      console.error('Failed to send message:', err);
      throw err;
    }
  };

  const formatPhoneNumber = (phone) => {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
    }
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  // Empty state - no conversation selected
  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-900/50 text-gray-400">
        <svg className="w-24 h-24 mb-6 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
        <p className="text-lg font-medium">Select a conversation</p>
        <p className="text-sm mt-1">Choose a contact to start messaging</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-gray-900/50 min-w-0">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-700 bg-gray-900/80 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <ContactAvatar contact={conversation.contact} size="md" />
            <div className="min-w-0">
              <h3 className="font-semibold text-white truncate">
                {conversation.contact?.name || formatPhoneNumber(conversation.contact?.phoneNumber)}
              </h3>
              {conversation.contact?.name && (
                <p className="text-sm text-gray-400">
                  {formatPhoneNumber(conversation.contact.phoneNumber)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Call button */}
            <button
              onClick={() => onCall?.(conversation.contact)}
              className="p-2 text-gray-400 hover:text-green-400 hover:bg-green-500/10 rounded-lg transition-colors"
              title="Start call"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </button>

            {/* Info button */}
            <button
              onClick={() => setShowContactInfo(!showContactInfo)}
              className={`p-2 rounded-lg transition-colors ${
                showContactInfo
                  ? 'text-blue-400 bg-blue-500/10'
                  : 'text-gray-400 hover:text-white hover:bg-gray-700'
              }`}
              title="Contact info"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          </div>
        </div>

        {/* From number selector */}
        {availableNumbers.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-gray-500">Send from:</span>
            <select
              value={selectedFromNumber || ''}
              onChange={(e) => onFromNumberChange?.(e.target.value)}
              className="flex-1 px-2 py-1 text-sm bg-gray-800 border border-gray-600 rounded text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="">Select number...</option>
              {availableNumbers.map((num) => (
                <option key={num.id} value={num.phoneNumber}>
                  {formatPhoneNumber(num.phoneNumber)}
                  {num.friendlyName && ` - ${num.friendlyName}`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Contact info panel */}
      {showContactInfo && (
        <div className="p-4 border-b border-gray-700 bg-gray-800/50">
          <div className="flex items-center gap-4">
            <ContactAvatar contact={conversation.contact} size="xl" />
            <div className="flex-1">
              <h4 className="font-semibold text-white text-lg">
                {conversation.contact?.name || 'Unknown Contact'}
              </h4>
              <p className="text-gray-400">{formatPhoneNumber(conversation.contact?.phoneNumber)}</p>
              {conversation.contact?.email && (
                <p className="text-sm text-gray-500">{conversation.contact.email}</p>
              )}
              {conversation.contact?.notes && (
                <p className="text-sm text-gray-500 mt-2">{conversation.contact.notes}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Messages area */}
      <div ref={containerRef} className="flex-1 overflow-y-auto p-4 space-y-1">
        {loading && timeline.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-full text-red-400">{error}</div>
        ) : timeline.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <svg className="w-16 h-16 mb-4 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
            </svg>
            <p>No messages yet</p>
            <p className="text-sm mt-1">Send a message to start the conversation</p>
          </div>
        ) : (
          <>
            {/* Date separators and messages */}
            {timeline.map((item, index) => {
              const currentDate = new Date(item.timestamp || item.data?.createdAt).toDateString();
              const prevDate = index > 0
                ? new Date(timeline[index - 1].timestamp || timeline[index - 1].data?.createdAt).toDateString()
                : null;

              const showDateSeparator = currentDate !== prevDate;

              return (
                <React.Fragment key={item.id}>
                  {showDateSeparator && (
                    <div className="flex items-center justify-center my-4">
                      <div className="px-3 py-1 bg-gray-800 rounded-full text-xs text-gray-400">
                        {formatDateSeparator(item.timestamp || item.data?.createdAt)}
                      </div>
                    </div>
                  )}
                  <MessageBubble message={item.type === 'call' ? item : item.data || item} />
                </React.Fragment>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Message input */}
      <MessageInput
        onSend={handleSendMessage}
        disabled={!selectedFromNumber}
        placeholder={selectedFromNumber ? 'Type a message...' : 'Select a number to send from'}
      />
    </div>
  );
};

// Helper function for date separators
const formatDateSeparator = (dateString) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });

  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
};

export default ChatWindow;
