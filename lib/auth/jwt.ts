// lib/auth/jwt.ts — Enterprise JWT Token Generator & Verification Engine

import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import { isClerkConfigured } from './clerk-config';

export interface UserPayload {
  sub: string; // User ID
  email: string;
  name: string;
  role: 'user' | 'admin';
  company?: string;
  plan: string;
}

const JWT_SECRET = process.env.JWT_SECRET || 'ghost-scraper-secure-production-jwt-secret-32-chars-2026';
const secretKey = new TextEncoder().encode(JWT_SECRET);

export const COOKIE_NAME = 'ghost_session';

/**
 * Signs an Access Token (1 hour validity)
 */
export async function signAccessToken(payload: UserPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(secretKey);
}

/**
 * Signs a Refresh Token (7 days validity)
 */
export async function signRefreshToken(payload: UserPayload): Promise<string> {
  return await new SignJWT({ ...payload, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secretKey);
}

/**
 * Verifies and decodes a JWT token
 */
export async function verifyToken(token: string): Promise<UserPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return {
      sub: payload.sub as string,
      email: payload.email as string,
      name: (payload.name as string) || '',
      role: (payload.role as 'user' | 'admin') || 'user',
      company: payload.company as string | undefined,
      plan: (payload.plan as string) || 'free',
    };
  } catch {
    return null;
  }
}

/**
 * Extracts and verifies the authenticated user via Clerk (when configured)
 * or falls back to legacy JWT Request headers / HTTP-only cookies.
 */
export async function getAuthUser(req?: Request): Promise<UserPayload | null> {
  if (isClerkConfigured()) {
    try {
      const session = await auth();
      if (session?.userId) {
        const user = await currentUser();
        const role =
          (user?.publicMetadata?.role as string) === 'admin' ? 'admin' : 'user';
        const plan = (user?.publicMetadata?.plan as string) || 'free';
        const email =
          user?.emailAddresses?.[0]?.emailAddress ||
          (session.sessionClaims?.email as string) ||
          '';
        return {
          sub: session.userId,
          email,
          name: user?.fullName || user?.firstName || '',
          role,
          company: (user?.publicMetadata?.company as string) || undefined,
          plan,
        };
      }
    } catch {
      // Fall through to legacy cookie check if Clerk context is unavailable
    }
  }

  let token: string | undefined;

  // 1. Check Bearer Authorization header if request is provided
  if (req) {
    const authHeader = req.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
  }

  // 2. Check Next.js HTTP-only cookies
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(COOKIE_NAME)?.value;
    } catch {
      // Cookies not accessible in current context
    }
  }

  if (!token) return null;
  return await verifyToken(token);
}

/**
 * Helper guard: requires authenticated user, throws 401 if missing
 */
export async function requireAuth(req?: Request): Promise<UserPayload> {
  const user = await getAuthUser(req);
  if (!user) {
    throw new Error('UNAUTHORIZED: Authentication credentials required.');
  }
  return user;
}

/**
 * Helper guard: requires administrator role, throws 403 if unauthorized
 */
export async function requireAdmin(req?: Request): Promise<UserPayload> {
  const user = await requireAuth(req);
  if (user.role !== 'admin') {
    throw new Error('FORBIDDEN: Elevated administrator privileges required.');
  }
  return user;
}
