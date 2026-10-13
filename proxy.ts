import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'ghost-scraper-secure-production-jwt-secret-32-chars-2026';
const secretKey = new TextEncoder().encode(JWT_SECRET);
const COOKIE_NAME = 'ghost_session';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminRoute = pathname.startsWith('/admin');
  const isDashboardRoute = pathname.startsWith('/dashboard');

  if (!isAdminRoute && !isDashboardRoute) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    const loginUrl = new URL('/login', req.url);
    if (isAdminRoute) {
      loginUrl.searchParams.set('gateway', 'admin');
    }
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, secretKey);
    const role = payload.role as string;

    // Strict Admin Gateway verification
    if (isAdminRoute && role !== 'admin') {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('gateway', 'admin');
      loginUrl.searchParams.set('error', 'forbidden');
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  } catch {
    // Invalid or expired token
    const loginUrl = new URL('/login', req.url);
    if (isAdminRoute) {
      loginUrl.searchParams.set('gateway', 'admin');
    }
    return NextResponse.redirect(loginUrl);
  }
}

export default proxy;

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*'],
};
