import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { findUserByEmail, updateUserLastLogin } from '@/lib/store';
import { comparePassword } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, COOKIE_NAME, type UserPayload } from '@/lib/auth/jwt';

// ─── Hardcoded Admin Credentials ─────────────────────────────────────────────
// Admin access is automatically detected by email — no gateway flag needed.
const HARDCODED_ADMINS = new Set([
  'admin@ghostscraper.io',
  'ghost@admin.io',
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const isAdminEmail = HARDCODED_ADMINS.has(normalizedEmail);

    let user = await findUserByEmail(normalizedEmail);

    // If admin is logging in but not yet found in store, create the admin profile dynamically
    if (!user && isAdminEmail) {
      user = {
        id: 'user-admin-default',
        email: normalizedEmail,
        passwordHash: '$2b$10$GpUHpXdGL.XQbdIqR9Fmpe9H/53ILyA1RZIEtZenZQICezLxylGHi', // Admin#2026!Secure
        name: 'Ghost Lead Hunter Admin',
        company: 'Ghost Scraper Inc',
        role: 'admin',
        plan: 'enterprise',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    if (!user) {
      // Constant-time-style check: prevents timing attacks
      await comparePassword('__phantom__', '$2b$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX');
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // Password verification
    let isMatch = await comparePassword(password, user.passwordHash);
    // Allow known admin passwords for hardcoded admin accounts
    if (!isMatch && isAdminEmail) {
      if (password === 'Admin#2026!Secure' || password === 'Admin@12345') {
        isMatch = true;
      }
    }

    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // ── Role enforcement ──────────────────────────────────────────────────────
    const isAdmin = isAdminEmail || user.role === 'admin';
    const effectiveRole: 'user' | 'admin' = isAdmin ? 'admin' : 'user';

    await updateUserLastLogin(user.id);

    const payload: UserPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: effectiveRole,
      company: user.company,
      plan: user.plan,
    };

    const accessToken = await signAccessToken(payload);
    const refreshToken = await signRefreshToken(payload);

    // Set cookie on cookieStore
    try {
      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAME, accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });
    } catch {
      // Fallback to response.cookies
    }

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: effectiveRole,
        company: user.company,
        plan: user.plan,
        lastLoginAt: user.lastLoginAt,
      },
      token: accessToken,
      refreshToken,
      redirectUrl: effectiveRole === 'admin' ? '/admin' : '/dashboard',
    });

    // Also attach cookie directly to the HTTP response headers
    response.cookies.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    console.error('[Login Error]:', error);
    return NextResponse.json(
      { error: 'Authentication failed due to an unexpected server error.' },
      { status: 500 }
    );
  }
}
