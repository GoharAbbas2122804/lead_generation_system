import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createUser, findUserByEmail } from '@/lib/store';
import { hashPassword, validatePasswordStrength } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, COOKIE_NAME, type UserPayload } from '@/lib/auth/jwt';

const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'ghost-admin-secret-2026';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, company, role = 'user', adminSecretCode } = body;

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Name, email, and password are required fields.' },
        { status: 400 }
      );
    }

    // Password strength verification
    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      return NextResponse.json(
        { error: passCheck.message || 'Password does not meet security requirements.' },
        { status: 400 }
      );
    }

    // Admin role authorization verification
    const requestedRole = role === 'admin' ? 'admin' : 'user';
    if (requestedRole === 'admin') {
      if (!adminSecretCode || adminSecretCode !== ADMIN_SECRET_KEY) {
        return NextResponse.json(
          {
            error: 'Invalid Admin Security Key. Elevated administrator registration requires authorization.',
            code: 'INVALID_ADMIN_KEY',
          },
          { status: 403 }
        );
      }
    }

    // Check if user already exists
    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please sign in instead.' },
        { status: 409 }
      );
    }

    // Secure bcrypt hashing
    const passwordHash = await hashPassword(password);

    // Persist new user
    const newUser = await createUser({
      email,
      passwordHash,
      name,
      company,
      role: requestedRole,
      plan: requestedRole === 'admin' ? 'enterprise' : 'pro',
    });

    const payload: UserPayload = {
      sub: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      company: newUser.company,
      plan: newUser.plan,
    };

    const accessToken = await signAccessToken(payload);
    const refreshToken = await signRefreshToken(payload);

    // Issue secure session cookie
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        company: newUser.company,
        plan: newUser.plan,
      },
      token: accessToken,
      refreshToken,
      redirectUrl: requestedRole === 'admin' ? '/admin' : '/dashboard',
    });
  } catch (error: any) {
    console.error('[API Auth Register Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to complete registration.' },
      { status: 500 }
    );
  }
}
