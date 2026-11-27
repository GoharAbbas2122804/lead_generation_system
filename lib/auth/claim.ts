const MAX_CLAIM_LENGTH = 120;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

/**
 * Strips ASCII control characters, trims surrounding whitespace, and caps
 * the landing claim query to 120 characters.
 */
export function sanitizeClaimQuery(raw: string | string[] | null | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, MAX_CLAIM_LENGTH).trim();
}

/**
 * Builds the `/login` redirect path from `/signup`, preserving a sanitized
 * `claim` query parameter when present.
 */
export function buildSignupLoginRedirect(rawClaim: string | string[] | null | undefined): string {
  const cleanClaim = sanitizeClaimQuery(rawClaim);
  if (!cleanClaim) return '/login?mode=signup';
  return `/login?mode=signup&claim=${encodeURIComponent(cleanClaim)}`;
}

/**
 * Always returns a safe relative `/dashboard/database?q=...` path when `claim`
 * is non-empty, preventing open-redirect injection.
 */
export function buildClaimRedirectTarget(rawClaim: string | string[] | null | undefined): string | null {
  const cleanClaim = sanitizeClaimQuery(rawClaim);
  if (!cleanClaim) return null;
  return `/dashboard/database?q=${encodeURIComponent(cleanClaim)}`;
}

/**
 * Validates that a redirect path is strictly relative to the current origin
 * (starts with `/` and never `//` or `/\`, verified with the WHATWG URL parser).
 */
export function getSafeRelativePath(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(CONTROL_CHARS_RE, '').trim();
  if (!cleaned.startsWith('/') || cleaned.startsWith('//') || cleaned.startsWith('/\\')) {
    return null;
  }
  try {
    const parsed = new URL(cleaned, 'https://placeholder.local');
    if (parsed.origin !== 'https://placeholder.local') return null;
    return cleaned;
  } catch {
    return null;
  }
}
