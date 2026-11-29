// app/api/auth/callback/google/route.ts — Handle Google OAuth 2.0 Token Exchange & Account Sync
import { NextRequest, NextResponse } from 'next/server';
import { saveGmailConnection } from '@/lib/store';
import { getAuthUser } from '@/lib/auth/jwt';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const host = req.headers.get('host') || 'localhost:3000';
  const protocol = req.headers.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const appBaseUrl = `${protocol}://${host}`;

  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  if (error) {
    console.error('[Google OAuth] Error received from Google:', error);
    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/email?gmail_error=${encodeURIComponent('Google sign-in was cancelled or denied.')}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/email?gmail_error=${encodeURIComponent('Missing authorization code from Google.')}`
    );
  }

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth Client credentials not configured on server.');
    }

    const redirectUri = `${appBaseUrl}/api/auth/callback/google`;

    // 1. Exchange authorization code for tokens
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      const errDetail = tokenData.error_description || tokenData.error || 'Failed to exchange token';
      throw new Error(`Token exchange failed: ${errDetail}`);
    }

    const accessToken = tokenData.access_token;
    const refreshToken = tokenData.refresh_token;
    const expiresIn = Number(tokenData.expires_in) || 3600;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    // 2. Fetch authenticated user profile to get their Gmail address
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!profileResponse.ok) {
      throw new Error('Failed to retrieve user profile from Google.');
    }

    const profileData = await profileResponse.json();
    const userEmail = (profileData.email || '').trim().toLowerCase();

    if (!userEmail) {
      throw new Error('No verified email returned by Google account.');
    }

    // 3. Obtain current local user if logged in
    const authUser = await getAuthUser(req).catch(() => null);
    const userId = authUser?.sub || 'default_user';

    // 4. Save Gmail connection with OAuth payload
    const oauthPayload = JSON.stringify({
      provider: 'oauth',
      accessToken,
      refreshToken: refreshToken || '', // Google only sends refresh_token on initial consent
      expiresAt,
      name: profileData.name || '',
      picture: profileData.picture || '',
    });

    await saveGmailConnection({
      email: userEmail,
      appPassword: `oauth:${oauthPayload}`,
      userId,
    });

    console.log(`[Google OAuth] Successfully connected Gmail account: ${userEmail}`);

    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/email?gmail_connected=true&email=${encodeURIComponent(userEmail)}`
    );
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown OAuth error';
    console.error('[Google OAuth] Exception during callback:', errorMsg);
    return NextResponse.redirect(
      `${appBaseUrl}/dashboard/email?gmail_error=${encodeURIComponent(errorMsg)}`
    );
  }
}
