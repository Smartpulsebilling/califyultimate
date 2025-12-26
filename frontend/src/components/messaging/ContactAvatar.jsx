/**
 * ContactAvatar Component
 * Displays contact avatar with initials fallback
 */

import React from 'react';

const ContactAvatar = ({ contact, size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-xl',
  };

  const getInitials = () => {
    if (!contact) return '?';

    if (contact.name) {
      const parts = contact.name.trim().split(' ');
      if (parts.length >= 2 && parts[0].length > 0 && parts[1].length > 0) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      if (parts.length > 0 && parts[0].length > 0) {
        return parts[0].substring(0, Math.min(2, parts[0].length)).toUpperCase();
      }
    }

    // Use last 2 digits of phone number
    if (contact.phoneNumber && contact.phoneNumber.length >= 2) {
      return contact.phoneNumber.slice(-2);
    }

    return '?';
  };

  const getBackgroundColor = () => {
    // Generate consistent color based on phone number or name
    const str = contact?.phoneNumber || contact?.name || '';
    const colors = [
      'bg-blue-600',
      'bg-purple-600',
      'bg-pink-600',
      'bg-indigo-600',
      'bg-cyan-600',
      'bg-teal-600',
      'bg-emerald-600',
      'bg-orange-600',
    ];

    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
  };

  if (contact?.avatar) {
    return (
      <div className={`relative ${className}`}>
        <img
          src={contact.avatar}
          alt={contact.name || 'Contact'}
          className={`${sizeClasses[size]} rounded-full object-cover ring-2 ring-gray-700`}
        />
        {contact.favorite && (
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-800" />
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div
        className={`${sizeClasses[size]} ${getBackgroundColor()} rounded-full flex items-center justify-center font-semibold text-white ring-2 ring-gray-700`}
      >
        {getInitials()}
      </div>
      {contact?.favorite && (
        <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-gray-800" />
      )}
    </div>
  );
};

export default ContactAvatar;
