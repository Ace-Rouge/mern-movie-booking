// Strict RFC-compliant email regex requiring a real domain and 2+ letter alphabetic TLD (rejects "a@1", "a@1.2", etc.)
const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

// Safe username regex: 2–40 chars, starts/ends with alphanumeric, allows spaces, _, -, .
const SAFE_USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,38}[a-zA-Z0-9]$/;

// Suspicious patterns used in SQL/NoSQL injection or script injection
const INJECTION_PATTERN = /(\$|\{|\}|;|'|"|--|\/\*|\*\/|<|>|\\|`|\b(?:select|drop|insert|delete|update|union|where)\b)/i;

function validateAndSanitizeUsername(rawName) {
  if (typeof rawName !== 'string') {
    return { valid: false, error: 'Invalid username format.' };
  }

  // Collapse extra whitespace and trim
  const cleaned = rawName.trim().replace(/\s+/g, ' ');

  if (cleaned.length < 2 || cleaned.length > 40) {
    return { valid: false, error: 'Username must be between 2 and 40 characters.' };
  }

  if (INJECTION_PATTERN.test(cleaned) || !SAFE_USERNAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      error:
        'Username can only contain letters, numbers, spaces, dots, hyphens, or underscores (no special symbols).',
    };
  }

  return { valid: true, value: cleaned };
}

function validateAndSanitizeEmail(rawEmail) {
  if (typeof rawEmail !== 'string') {
    return { valid: false, error: 'Invalid email format.' };
  }

  const cleaned = rawEmail.trim().toLowerCase();

  if (
    cleaned.length > 254 ||
    cleaned.includes('..') ||
    INJECTION_PATTERN.test(cleaned) ||
    !STRICT_EMAIL_REGEX.test(cleaned)
  ) {
    return {
      valid: false,
      error: 'Please enter a valid email address (e.g., name@gmail.com).',
    };
  }

  return { valid: true, value: cleaned };
}

module.exports = {
  STRICT_EMAIL_REGEX,
  SAFE_USERNAME_REGEX,
  validateAndSanitizeUsername,
  validateAndSanitizeEmail,
};