import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { findUserByEmail, updateUserLastLogin } from '@/lib/store';
import { comparePassword } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, COOKIE_NAME, type UserPayload } from '@/lib/auth/jwt';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password, gateway } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    // Role-based gateway verification
    if (gateway === 'admin' && user.role !== 'admin') {
      return NextResponse.json(
        {
          error: 'Access denied: This portal is strictly restricted to platform administrators.',
          code: 'ADMIN_GATEWAY_DENIED',
        },
        { status: 403 }
      );
    }

    // Update last login timestamp asynchronously
    await updateUserLastLogin(user.id);

    const payload: UserPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      company: user.company,
      plan: user.plan,
    };

    const accessToken = await signAccessToken(payload);
    const refreshToken = await signRefreshToken(payload);

    // Set secure HTTP-Only session cookie
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days session
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        company: user.company,
        plan: user.plan,
        lastLoginAt: user.lastLoginAt,
      },
      token: accessToken,
      refreshToken,
      redirectUrl: user.role === 'admin' && gateway === 'admin' ? '/admin' : '/dashboard',
    });
  } catch (error: any) {
    console.error('[API Auth Login Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Authentication failed due to an unexpected error.' },
      { status: 500 }
    );
  }
}
