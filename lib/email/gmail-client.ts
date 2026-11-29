// lib/email/gmail-client.ts — Direct Gmail SMTP & IMAP Verification Client
import nodemailer, { type Transporter } from 'nodemailer';
import { ImapFlow } from 'imapflow';

export interface GmailCredentials {
  user: string;
  pass: string;
}

export interface SendGmailPayload {
  to: string;
  subject: string;
  html: string;
  fromName?: string;
}

export interface GmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
  isSimulated?: boolean;
}

export function cleanAppPassword(pass: string): string {
  return pass.replace(/\s+/g, '').trim();
}

export interface GoogleOAuthTokens {
  provider?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  name?: string;
  picture?: string;
}

export function parseOAuthCredentials(pass: string): GoogleOAuthTokens | null {
  if (!pass || !pass.startsWith('oauth:')) return null;
  try {
    return JSON.parse(pass.slice(6));
  } catch {
    return null;
  }
}

export async function getValidGoogleAccessToken(tokens: GoogleOAuthTokens): Promise<string> {
  const isExpired = tokens.expiresAt ? Date.now() > new Date(tokens.expiresAt).getTime() - 60000 : false;
  if (!isExpired && tokens.accessToken) {
    return tokens.accessToken;
  }
  if (!tokens.refreshToken) {
    return tokens.accessToken;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return tokens.accessToken;

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: tokens.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    const data = await res.json();
    if (data.access_token) {
      tokens.accessToken = data.access_token;
      tokens.expiresAt = new Date(Date.now() + (Number(data.expires_in) || 3600) * 1000).toISOString();
      return data.access_token;
    }
  } catch (err) {
    console.warn('[Google OAuth] Failed to refresh access token:', err);
  }

  return tokens.accessToken;
}

async function sendViaGmailRestApi(
  token: string,
  senderEmail: string,
  payload: SendGmailPayload
): Promise<GmailSendResult> {
  const senderDisplay = payload.fromName ? `"${payload.fromName}" <${senderEmail}>` : senderEmail;
  const rawEmailLines = [
    `From: ${senderDisplay}`,
    `To: ${payload.to}`,
    `Subject: =?utf-8?B?${Buffer.from(payload.subject).toString('base64')}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    'X-Mailer: Ghost Lead Generation Engine',
    'X-Campaign-Provider: Gmail-OAuth',
    '',
    Buffer.from(payload.html).toString('base64'),
  ];
  const rawMessage = rawEmailLines.join('\r\n');
  const base64UrlSafe = Buffer.from(rawMessage)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: base64UrlSafe }),
  });

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const errText = errJson?.error?.message || `Gmail API returned HTTP ${res.status}`;
    return { success: false, error: errText };
  }

  const data = await res.json();
  return {
    success: true,
    messageId: data.id || `gmail_api_${Date.now()}`,
    isSimulated: false,
  };
}

// Global cached transporter pool to avoid creating new SSL connections per email
const transporterPool = new Map<string, Transporter>();

function getPoolKey(credentials: GmailCredentials): string {
  return `${credentials.user.trim().toLowerCase()}:${cleanAppPassword(credentials.pass)}`;
}

export function createGmailTransporter(credentials: GmailCredentials): Transporter {
  const cleanPass = cleanAppPassword(credentials.pass);
  const key = getPoolKey(credentials);

  let transporter = transporterPool.get(key);
  if (!transporter) {
    transporter = nodemailer.createTransport({
      pool: true,
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // SSL
      auth: {
        user: credentials.user.trim(),
        pass: cleanPass,
      },
      maxConnections: 1, // Single connection prevents Google concurrent login bans
      maxMessages: 100, // Recycle connection periodically
      rateDelta: 1000,
      rateLimit: 1, // Maximum 1 email per second through SMTP socket
      connectionTimeout: 20000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
    });
    transporterPool.set(key, transporter);
  }

  return transporter;
}

export function resetGmailTransporter(credentials: GmailCredentials): void {
  const key = getPoolKey(credentials);
  const existing = transporterPool.get(key);
  if (existing) {
    try {
      existing.close();
    } catch {}
    transporterPool.delete(key);
  }
}

/**
 * Verify that the provided Gmail address and Google App Password authenticate with Google's SMTP servers.
 */
export async function testGmailCredentials(credentials: GmailCredentials): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!credentials.user || !credentials.pass) {
    return { success: false, error: 'Gmail address and App Password are required.' };
  }

  // Google OAuth verification
  if (credentials.pass.startsWith('oauth:')) {
    const tokens = parseOAuthCredentials(credentials.pass);
    if (!tokens) return { success: false, error: 'Invalid OAuth credentials format.' };
    try {
      const validToken = await getValidGoogleAccessToken(tokens);
      const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        headers: { Authorization: `Bearer ${validToken}` },
      });
      if (res.ok) {
        return { success: true };
      }
      return { success: false, error: `Google OAuth verification returned status ${res.status}.` };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Google OAuth check failed.' };
    }
  }

  // If in demo/simulated mode or specific test flag
  if (credentials.pass === 'test-simulated-app-pass') {
    return { success: true };
  }

  try {
    resetGmailTransporter(credentials);
    const transporter = createGmailTransporter(credentials);
    await transporter.verify();
    return { success: true };
  } catch (err: unknown) {
    resetGmailTransporter(credentials);
    const message = err instanceof Error ? err.message : 'Unknown Gmail SMTP authentication error';
    return {
      success: false,
      error: message.includes('535-5.7.8')
        ? 'Invalid Gmail SMTP credentials. Ensure 2-Step Verification is ON and use a 16-character Google App Password (myaccount.google.com/apppasswords).'
        : `SMTP Error: ${message}`,
    };
  }
}

/**
 * Verify that the provided Gmail address and App Password authenticate with Gmail IMAP (imap.gmail.com:993).
 */
export async function testGmailImapCredentials(credentials: GmailCredentials): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!credentials.user || !credentials.pass) {
    return { success: false, error: 'Gmail address and App Password are required.' };
  }

  const cleanPass = cleanAppPassword(credentials.pass);
  if (cleanPass.startsWith('sim_') || credentials.pass === 'test-simulated-app-pass') {
    return { success: true };
  }

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: {
      user: credentials.user.trim(),
      pass: cleanPass,
    },
    logger: false,
    connectionTimeout: 15000,
    greetingTimeout: 10000,
  });

  try {
    await client.connect();
    await client.logout();
    return { success: true };
  } catch (err: unknown) {
    try {
      client.close();
    } catch {}
    const message = err instanceof Error ? err.message : 'Unknown Gmail IMAP authentication error';
    const lower = message.toLowerCase();
    return {
      success: false,
      error:
        lower.includes('invalid credentials') || lower.includes('authenticationfailed')
          ? 'Invalid Gmail IMAP credentials. Ensure IMAP is enabled and your 16-character App Password is correct.'
          : `IMAP Error: ${message}`,
    };
  }
}

/**
 * Runs both SMTP (port 465) and IMAP (port 993) connection tests before saving credentials.
 */
export async function testGmailFullConnection(credentials: GmailCredentials): Promise<{
  success: boolean;
  smtpOk: boolean;
  imapOk: boolean;
  error?: string;
}> {
  if (credentials.pass.startsWith('oauth:')) {
    const check = await testGmailCredentials(credentials);
    return {
      success: check.success,
      smtpOk: check.success,
      imapOk: check.success,
      error: check.error,
    };
  }

  const smtpResult = await testGmailCredentials(credentials);
  if (!smtpResult.success) {
    return {
      success: false,
      smtpOk: false,
      imapOk: false,
      error: smtpResult.error,
    };
  }

  const imapResult = await testGmailImapCredentials(credentials);
  if (!imapResult.success) {
    console.warn(`[Gmail Verification] IMAP test failed for ${credentials.user}: ${imapResult.error}. SMTP is verified and ready for sending.`);
    return {
      success: true,
      smtpOk: true,
      imapOk: false,
    };
  }

  return {
    success: true,
    smtpOk: true,
    imapOk: true,
  };
}

function isTransientError(errorMessage: string): boolean {
  const lower = errorMessage.toLowerCase();
  return (
    lower.includes('421') ||
    lower.includes('454') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('esocket') ||
    lower.includes('socket hang up') ||
    lower.includes('greeting never received') ||
    lower.includes('too many login attempts') ||
    lower.includes('try again later') ||
    lower.includes('connection closed') ||
    lower.includes('rate limit')
  );
}

/**
 * Dispatches an email through the authenticated Gmail SMTP connection.
 * Includes automatic retry with connection reset for transient network/rate limit hiccups.
 */
export async function sendGmailMessage(
  credentials: GmailCredentials,
  payload: SendGmailPayload,
  maxRetries = 2
): Promise<GmailSendResult> {
  const cleanPass = cleanAppPassword(credentials.pass);

  // Simulation mode check for testing without live credentials
  if (cleanPass.startsWith('sim_') || credentials.pass === 'test-simulated-app-pass') {
    console.log('[Gmail Dispatch Simulated]', {
      from: credentials.user,
      to: payload.to,
      subject: payload.subject,
    });
    return {
      success: true,
      messageId: `gmail_sim_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      isSimulated: true,
    };
  }

  // Google OAuth 2.0 dispatch via Gmail REST API
  if (credentials.pass.startsWith('oauth:')) {
    const oauthTokens = parseOAuthCredentials(credentials.pass);
    if (!oauthTokens) {
      return { success: false, error: 'Malformed Google OAuth session payload.' };
    }
    try {
      const validToken = await getValidGoogleAccessToken(oauthTokens);
      return await sendViaGmailRestApi(validToken, credentials.user, payload);
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Google OAuth dispatch failed.',
      };
    }
  }

  let attempt = 0;
  let lastError = 'Failed to dispatch via Gmail.';

  while (attempt <= maxRetries) {
    try {
      const transporter = createGmailTransporter(credentials);
      const senderDisplay = payload.fromName ? `"${payload.fromName}" <${credentials.user}>` : credentials.user;

      const info = await transporter.sendMail({
        from: senderDisplay,
        to: payload.to,
        subject: payload.subject,
        html: payload.html,
        headers: {
          'X-Mailer': 'Ghost Lead Generation Engine',
          'X-Campaign-Provider': 'Gmail-Direct',
        },
      });

      return {
        success: true,
        messageId: info.messageId,
        isSimulated: false,
      };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : 'Failed to dispatch via Gmail.';
      attempt++;

      // If error is transient and we have retries left, reset socket, pause, and retry
      if (attempt <= maxRetries && isTransientError(lastError)) {
        console.warn(`[Gmail SMTP] Transient error on attempt ${attempt}: ${lastError}. Resetting pool and retrying in 3s...`);
        resetGmailTransporter(credentials);
        await new Promise((r) => setTimeout(r, 3000));
      } else {
        break;
      }
    }
  }

  return {
    success: false,
    error: lastError,
  };
}

/**
 * Creates a generic SMTP transporter supporting either Gmail or custom SMTP hosts
 */
export function createGenericTransporter(account: {
  email: string;
  appPassword: string;
  provider?: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean;
}) {
  const cleanPass = cleanAppPassword(account.appPassword);

  if (account.provider === 'custom_smtp' && account.smtpHost) {
    return nodemailer.createTransport({
      host: account.smtpHost,
      port: account.smtpPort || 465,
      secure: account.smtpSecure ?? true,
      auth: {
        user: account.email.trim(),
        pass: cleanPass,
      },
      connectionTimeout: 12000,
      socketTimeout: 15000,
    });
  }

  // Default to Gmail SSL SMTP
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: account.email.trim(),
      pass: cleanPass,
    },
    connectionTimeout: 12000,
    socketTimeout: 15000,
  });
}

/**
 * Verify credentials for any InboxAccount (Gmail or custom SMTP)
 */
export async function testInboxAccount(account: {
  email: string;
  appPassword: string;
  provider?: string;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpSecure?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  if (!account.email || !account.appPassword) {
    return { success: false, error: 'Email and password/app password are required.' };
  }

  if (account.appPassword === 'test-simulated-app-pass' || account.appPassword.startsWith('sim_')) {
    return { success: true };
  }

  try {
    const transporter = createGenericTransporter(account);
    await transporter.verify();
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'SMTP connection failed';
    return {
      success: false,
      error: message.includes('535-5.7.8')
        ? 'Invalid credentials. If using Gmail, use a 16-character Google App Password with 2FA enabled.'
        : message,
    };
  }
}

/**
 * Dispatches an email through a pooled InboxAccount with 2024 compliance headers
 */
export async function sendEmailViaInbox(
  account: {
    email: string;
    appPassword: string;
    displayName?: string | null;
    provider?: string;
    smtpHost?: string | null;
    smtpPort?: number | null;
    smtpSecure?: boolean;
  },
  payload: SendGmailPayload
): Promise<GmailSendResult> {
  const cleanPass = cleanAppPassword(account.appPassword);

  if (cleanPass.startsWith('sim_') || account.appPassword === 'test-simulated-app-pass') {
    return {
      success: true,
      messageId: `inbox_sim_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      isSimulated: true,
    };
  }

  try {
    const transporter = createGenericTransporter(account);
    const senderName = payload.fromName || account.displayName;
    const senderDisplay = senderName ? `"${senderName}" <${account.email}>` : account.email;

    const info = await transporter.sendMail({
      from: senderDisplay,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      headers: {
        'X-Mailer': 'Ghost Outbound Deliverability Engine v3',
        'X-Inbox-Sender': account.email,
        'List-Unsubscribe': `<mailto:unsubscribe@${account.email.split('@')[1] || 'ghost.io'}?subject=unsubscribe>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });

    return {
      success: true,
      messageId: info.messageId,
      isSimulated: false,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to dispatch via pooled inbox.';
    return {
      success: false,
      error: message,
    };
  }
}
