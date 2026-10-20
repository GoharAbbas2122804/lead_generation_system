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
