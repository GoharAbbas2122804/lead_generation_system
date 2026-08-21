// lib/email/resend-client.ts — Resend Email Delivery Engine

import { Resend } from 'resend';

export interface SendEmailPayload {
  to: string;
  from?: string;
  subject: string;
  html: string;
  replyTo?: string;
  tags?: { name: string; value: string }[];
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  isSimulated?: boolean;
}

export async function sendOutreachEmail(
  payload: SendEmailPayload,
  overrideApiKey?: string
): Promise<SendEmailResult> {
  const apiKey = overrideApiKey || process.env.RESEND_API_KEY;

  if (!apiKey || apiKey.includes('your_resend_api_key_here')) {
    console.log('[Resend Email Simulated]', {
      to: payload.to,
      subject: payload.subject,
    });
    return {
      success: true,
      messageId: `sim_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      isSimulated: true,
    };
  }

  try {
    const resend = new Resend(apiKey);
    const sender = payload.from || 'LeadGen System <outreach@resend.dev>';

    const response = await resend.emails.send({
      from: sender,
      to: [payload.to],
      subject: payload.subject,
      html: payload.html,
      replyTo: payload.replyTo,
      tags: payload.tags || [
        { name: 'campaign', value: 'cold-outreach' },
        { name: 'source', value: 'google-maps' },
      ],
      headers: {
        'X-Entity-Ref-ID': `leadgen_${Date.now()}`,
      },
    });

    if (response.error) {
      return {
        success: false,
        error: response.error.message,
      };
    }

    return {
      success: true,
      messageId: response.data?.id,
      isSimulated: false,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown resend error';
    return {
      success: false,
      error: errorMessage,
    };
  }
}
