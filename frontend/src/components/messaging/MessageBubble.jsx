/**
 * MessageBubble Component
 * Displays individual message with styling based on direction
 */

import React from 'react';

const MessageBubble = ({ message, showTimestamp = false }) => {
  const isOutbound = message.direction === 'OUTBOUND';
  const isCall = message.type === 'call';

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    if (diffDays === 0) {
      return timeStr;
    } else if (diffDays === 1) {
      return `Yesterday ${timeStr}`;
    } else if (diffDays < 7) {
      return date.toLocaleDateString('en-US', { weekday: 'short' }) + ' ' + timeStr;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + timeStr;
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusIcon = () => {
    switch (message.status) {
      case 'DELIVERED':
        return (
          <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L3 12.586l8.293-8.293a1 1 0 011.414 0z" clipRule="evenodd" transform="translate(4, 0)" />
          </svg>
        );
      case 'SENT':
        return (
          <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        );
      case 'FAILED':
        return (
          <svg className="w-4 h-4 text-red-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
        );
    }
  };

  // Render call event as centered card
  if (isCall) {
    return (
      <div className="flex justify-center my-4">
        <div className="flex items-center gap-3 px-4 py-2 bg-gray-800/50 rounded-full border border-gray-700">
          <div className={`p-2 rounded-full ${message.data?.status === 'COMPLETED' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
            {message.data?.direction === 'INBOUND' ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            )}
          </div>
          <div className="text-sm">
            <span className="text-gray-300">
              {message.data?.direction === 'INBOUND' ? 'Incoming call' : 'Outgoing call'}
            </span>
            {message.data?.duration > 0 && (
              <span className="text-gray-500 ml-2">
                {formatDuration(message.data.duration)}
              </span>
            )}
          </div>
          <span className="text-xs text-gray-500">
            {formatTime(message.timestamp || message.data?.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  // Render message bubble
  return (
    <div className={`flex ${isOutbound ? 'justify-end' : 'justify-start'} mb-2 group`}>
      <div className={`max-w-[70%] ${isOutbound ? 'order-1' : ''}`}>
        <div
          className={`px-4 py-2 rounded-2xl ${
            isOutbound
              ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-br-sm'
              : 'bg-gray-700 text-gray-100 rounded-bl-sm'
          }`}
        >
          {/* Media attachments */}
          {message.mediaUrls && message.mediaUrls.length > 0 && (
            <div className="mb-2 space-y-2">
              {message.mediaUrls.map((url, index) => (
                <img
                  key={index}
                  src={url}
                  alt="Media"
                  className="max-w-full rounded-lg cursor-pointer hover:opacity-90"
                  onClick={() => window.open(url, '_blank')}
                />
              ))}
            </div>
          )}

          {/* Message body */}
          <p className="text-sm whitespace-pre-wrap break-words">{message.body}</p>
        </div>

        {/* Timestamp and status */}
        <div
          className={`flex items-center gap-1 mt-1 text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity ${
            isOutbound ? 'justify-end' : 'justify-start'
          }`}
        >
          <span>{formatTime(message.createdAt || message.sentAt)}</span>
          {isOutbound && getStatusIcon()}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
