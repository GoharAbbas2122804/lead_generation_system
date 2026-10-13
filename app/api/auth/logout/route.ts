import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { COOKIE_NAME } from '@/lib/auth/jwt';

export async function POST() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);

    // Also explicitly set expired cookie to ensure browser removal
    cookieStore.set(COOKIE_NAME, '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return NextResponse.json({
      success: true,
      message: 'Session terminated successfully.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Logout failed' },
      { status: 500 }
    );
  }
}
