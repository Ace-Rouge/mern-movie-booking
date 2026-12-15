export const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]{0,62}[a-zA-Z0-9])?@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

export const SAFE_USERNAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,38}[a-zA-Z0-9]$/;

// Strips unsafe symbols live while typing in the username field
export function sanitizeUsernameInput(rawValue) {
  return String(rawValue || '').replace(/[^a-zA-Z0-9 _.-]/g, '');
}

export function validateUsername(rawName) {
  const cleaned = String(rawName || '').trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 40) {
    return { valid: false, error: 'Username must be 2–40 characters long.' };
  }
  if (!SAFE_USERNAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      error:
        'Username must start and end with a letter or number (only letters, numbers, spaces, _, -, . allowed).',
    };
  }
  return { valid: true, value: cleaned };
}

export function validateEmail(rawEmail) {
  const cleaned = String(rawEmail || '').trim().toLowerCase();
  if (
    !cleaned ||
    cleaned.length > 254 ||
    cleaned.includes('..') ||
    !STRICT_EMAIL_REGEX.test(cleaned)
  ) {
    return {
      valid: false,
      error: 'Enter a valid email address with a real domain (e.g., name@gmail.com).',
    };
  }
  return { valid: true, value: cleaned };
}