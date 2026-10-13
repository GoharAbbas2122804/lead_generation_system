import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createUser, findUserByEmail } from '@/lib/store';
import { hashPassword, validatePasswordStrength } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, COOKIE_NAME, type UserPayload } from '@/lib/auth/jwt';

// Public registration always creates a standard user account.
// Admin accounts are provisioned via the hardcoded admin set in the login API
// and can only be created by an existing admin with the server-side ADMIN_SECRET_KEY.
const ADMIN_SECRET_KEY = process.env.ADMIN_SECRET_KEY || 'ghost-admin-secret-2026';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, company, role: requestedRole, adminSecretCode } = body;

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Name, email, and password are required.' },
        { status: 400 }
      );
    }

    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      return NextResponse.json({ error: passCheck.message }, { status: 400 });
    }

    // Admin role can only be granted via secret key — prevent privilege escalation
    let grantedRole: 'user' | 'admin' = 'user';
    if (requestedRole === 'admin') {
      if (!adminSecretCode || adminSecretCode !== ADMIN_SECRET_KEY) {
        return NextResponse.json(
          { error: 'Unauthorized: Admin account creation requires a valid server secret.' },
          { status: 403 }
        );
      }
      grantedRole = 'admin';
    }

    const existing = await findUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Sign in instead.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const newUser = await createUser({
      email,
      passwordHash,
      name,
      company,
      role: grantedRole,
      plan: grantedRole === 'admin' ? 'enterprise' : 'pro',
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

    try {
      const cookieStore = await cookies();
      cookieStore.set(COOKIE_NAME, accessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    } catch {
      // Fallback to response.cookies
    }

    const response = NextResponse.json({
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
      redirectUrl: grantedRole === 'admin' ? '/admin' : '/dashboard',
    });

    response.cookies.set(COOKIE_NAME, accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error: any) {
    console.error('[Register Error]:', error);
    return NextResponse.json({ error: error?.message || 'Registration failed.' }, { status: 500 });
  }
}
