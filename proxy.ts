import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { jwtVerify } from 'jose';
import { isClerkConfigured } from './lib/auth/clerk-config';

const JWT_SECRET = process.env.JWT_SECRET || '';
const secretKey = new TextEncoder().encode(JWT_SECRET);
const COOKIE_NAME = 'ghost_session';

const isProtectedRoute = createRouteMatcher(['/dashboard(.*)', '/admin(.*)']);
const isAdminRouteMatcher = createRouteMatcher(['/admin(.*)']);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (!isProtectedRoute(req)) return NextResponse.next();

  const session = await auth();
  if (!session.userId) {
    const signInUrl = new URL('/sign-in', req.url);
    signInUrl.searchParams.set('redirect_url', req.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  if (isAdminRouteMatcher(req)) {
    const role = (session.sessionClaims?.metadata as { role?: string } | undefined)?.role;
    if (role !== 'admin') {
      const deniedUrl = new URL('/dashboard', req.url);
      deniedUrl.searchParams.set('error', 'forbidden');
      return NextResponse.redirect(deniedUrl);
    }
  }

  return NextResponse.next();
});

async function legacyProxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isAdminRoute = pathname.startsWith('/admin');
  const isDashboardRoute = pathname.startsWith('/dashboard');

  if (!isAdminRoute && !isDashboardRoute) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token || !JWT_SECRET) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const { payload } = await jwtVerify(token, secretKey);
    if (isAdminRoute && (payload.role as string) !== 'admin') {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('error', 'forbidden');
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  } catch {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }
}

export function proxy(req: NextRequest, event: any) {
  if (isClerkConfigured()) {
    return clerkHandler(req, event);
  }
  return legacyProxy(req);
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
