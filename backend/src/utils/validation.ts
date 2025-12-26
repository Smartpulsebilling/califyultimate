/**
 * Validation Utilities
 * Common validation functions for input sanitization and format checking
 */

/**
 * Validate E.164 phone number format
 * E.164 format: +[country code][subscriber number]
 * Example: +12125551234
 */
export function isValidE164PhoneNumber(phoneNumber: string): boolean {
  if (!phoneNumber) return false;

  // E.164 format: starts with +, followed by 1-15 digits
  const e164Regex = /^\+[1-9]\d{1,14}$/;
  return e164Regex.test(phoneNumber);
}

/**
 * Format phone number to E.164
 * Attempts to convert various formats to E.164
 */
export function formatToE164(phoneNumber: string, defaultCountryCode: string = '1'): string {
  if (!phoneNumber) return '';

  // Remove all non-digit characters
  const digitsOnly = phoneNumber.replace(/\D/g, '');

  // If already starts with country code
  if (phoneNumber.startsWith('+')) {
    return phoneNumber;
  }

  // If it's a 10-digit US number, add +1
  if (digitsOnly.length === 10 && defaultCountryCode === '1') {
    return `+1${digitsOnly}`;
  }

  // If it's 11 digits starting with 1, add +
  if (digitsOnly.length === 11 && digitsOnly.startsWith('1')) {
    return `+${digitsOnly}`;
  }

  // Otherwise, add default country code
  return `+${defaultCountryCode}${digitsOnly}`;
}

/**
 * Sanitize string input to prevent XSS
 * Removes potentially dangerous HTML/script tags
 */
export function sanitizeString(input: string): string {
  if (!input) return '';

  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
    .trim();
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  if (!email) return false;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Sanitize object by sanitizing all string values
 */
export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const sanitized: any = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized as T;
}
