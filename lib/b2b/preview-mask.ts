// lib/b2b/preview-mask.ts — Server-Side Preview Masking & Search Auth Guard
import type { NextRequest } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import type { GlobalLeadRecord } from '@/lib/b2b/types';

export const PREVIEW_MAX_LIMIT = 5;
const AUTH_MAX_LIMIT = 100;
const DEFAULT_AUTH_LIMIT = 25;

export interface SearchRequestAccess {
  allowed: boolean;
  isPreview: boolean;
  clampedLimit: number;
}

/**
 * Masks the local part of an email address for unauthenticated public previews
 * while preserving the domain so business authenticity remains verifiable.
 */
export function maskEmailForPreview(email: string): string {
  const trimmed = email.trim();
  if (!trimmed) return '';
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '***';
  const domain = trimmed.slice(atIndex + 1);
  return `${trimmed[0]}***@${domain}`;
}

/**
 * Masks the trailing 4 digits of a phone number while keeping region/area
 * formatting visible for public preview cards.
 */
export function maskPhoneForPreview(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  let remainingToMask = 4;
  const chars = trimmed.split('');
  for (let i = chars.length - 1; i >= 0 && remainingToMask > 0; i--) {
    if (chars[i] >= '0' && chars[i] <= '9') {
      chars[i] = '*';
      remainingToMask--;
    }
  }
  return chars.join('');
}

/**
 * Returns a copy of a GlobalLeadRecord with direct contact fields masked.
 */
export function projectLeadForPreview(lead: GlobalLeadRecord): GlobalLeadRecord {
  return {
    ...lead,
    email: lead.email ? maskEmailForPreview(lead.email) : lead.email,
    emails: Array.isArray(lead.emails)
      ? lead.emails.map(maskEmailForPreview).filter(Boolean)
      : [],
    phone: lead.phone ? maskPhoneForPreview(lead.phone) : lead.phone,
  };
}

/**
 * Enforces JWT authentication on full B2B search while allowing unauthenticated
 * requests strictly in preview=true mode with result limit clamped <= 5.
 */
export async function resolveSearchRequestAccess(
  req: NextRequest,
  previewParam: string | null,
  requestedLimit: number
): Promise<SearchRequestAccess> {
  const user = await getAuthUser(req);

  if (user) {
    const safeLimit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.floor(requestedLimit)
        : DEFAULT_AUTH_LIMIT;
    return {
      allowed: true,
      isPreview: false,
      clampedLimit: Math.min(safeLimit, AUTH_MAX_LIMIT),
    };
  }

  if (previewParam === 'true') {
    const safePreviewLimit =
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.floor(requestedLimit)
        : PREVIEW_MAX_LIMIT;
    return {
      allowed: true,
      isPreview: true,
      clampedLimit: Math.min(safePreviewLimit, PREVIEW_MAX_LIMIT),
    };
  }

  return {
    allowed: false,
    isPreview: false,
    clampedLimit: 0,
  };
}
