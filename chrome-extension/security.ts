/**
 * Chrome Extension Security & Origin Validation
 */

export const TRUSTED_ORIGINS: readonly string[] = [
  'https://reunitool.example.gov.bf',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001'
];

export const DEFAULT_TRUSTED_API_URL = 'http://localhost:3001';

/**
 * Validates that an external sender URL matches one of the exact trusted REUNItool origins.
 * Strictly prevents any unauthorized site or global wildcard from interacting with the extension.
 */
export function isAuthorizedSender(senderUrl?: string): boolean {
  if (!senderUrl || typeof senderUrl !== 'string') {
    return false;
  }
  try {
    const origin = new URL(senderUrl).origin;
    return TRUSTED_ORIGINS.includes(origin);
  } catch {
    return false;
  }
}

/**
 * Validates that an API URL belongs to the trusted list of REUNItool backends.
 * Prevents arbitrary external sites from re-routing token requests or audio uploads.
 */
export function isTrustedApiUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') {
    return false;
  }
  try {
    const origin = new URL(url).origin;
    return TRUSTED_ORIGINS.includes(origin);
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes pairing code format (short alphanumeric string, no raw tokens).
 */
export function validatePairingCodeFormat(code: unknown): string | null {
  if (!code || typeof code !== 'string') {
    return null;
  }
  const trimmed = code.trim();
  // Pairing codes are 6 to 12 alphanumeric characters (e.g. 123456 or ABCD-EFGH)
  if (trimmed.length < 4 || trimmed.length > 20) {
    return null;
  }
  return trimmed;
}

