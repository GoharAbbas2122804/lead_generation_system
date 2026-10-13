import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { findUserByEmail, updateUserLastLogin } from '@/lib/store';
import { comparePassword } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, COOKIE_NAME, type UserPayload } from '@/lib/auth/jwt';

// ─── Hardcoded Admin Credentials ─────────────────────────────────────────────
// These are the only admin accounts in the system.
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
    const user = await findUserByEmail(normalizedEmail);

    if (!user) {
      // Constant-time-style: always compare even if user not found (prevents timing attacks)
      await comparePassword('__phantom__', '$2b$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX');
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // ── Role enforcement: admin only if hardcoded set OR DB says admin ────────
    const isAdmin = HARDCODED_ADMINS.has(normalizedEmail) || user.role === 'admin';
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

    // Secure HTTP-Only session cookie
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return NextResponse.json({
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
  } catch (error: any) {
    console.error('[Login Error]:', error);
    return NextResponse.json(
      { error: 'Authentication failed due to an unexpected server error.' },
      { status: 500 }
    );
  }
}
