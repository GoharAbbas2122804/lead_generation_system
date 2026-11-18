// lib/email/gmail-client.ts — Direct Gmail SMTP Client & Integration Engine
import nodemailer from 'nodemailer';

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

export function createGmailTransporter(credentials: GmailCredentials) {
  const cleanPass = cleanAppPassword(credentials.pass);
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true, // SSL
    auth: {
      user: credentials.user.trim(),
      pass: cleanPass,
    },
    // Prevent hanging sockets on slow networks
    connectionTimeout: 12000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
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

  // If in demo/simulated mode or specific test flag
  if (credentials.pass === 'test-simulated-app-pass') {
    return { success: true };
  }

  try {
    const transporter = createGmailTransporter(credentials);
    await transporter.verify();
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown Gmail SMTP authentication error';
    return {
      success: false,
      error: message.includes('535-5.7.8')
        ? 'Invalid Gmail credentials. Please ensure you are using a 16-character Google App Password (not your normal Google password) generated from your Google Account security settings.'
        : message,
    };
  }
}

/**
 * Dispatches an email through the authenticated Gmail SMTP connection.
 */
export async function sendGmailMessage(
  credentials: GmailCredentials,
  payload: SendGmailPayload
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
    const message = err instanceof Error ? err.message : 'Failed to dispatch via Gmail.';
    return {
      success: false,
      error: message,
    };
  }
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
