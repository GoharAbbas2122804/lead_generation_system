// lib/scraper/smtp-verifier.ts — RFC-5321 Deep SMTP Handshake & Catch-All Verifier

import dns from 'dns';
import net from 'net';

export type VerificationStatus =
  | 'deliverable'
  | 'catch_all'
  | 'undeliverable'
  | 'disposable'
  | 'mx_only_port25_blocked'
  | 'invalid_syntax';

export interface EmailVerificationResult {
  email: string;
  isValid: boolean;
  status: VerificationStatus;
  mxFound: boolean;
  mxHost?: string;
  smtpConnected: boolean;
  isCatchAll: boolean;
  isRoleBased: boolean;
  isDisposable: boolean;
  smtpCode?: number;
  latencyMs: number;
  reason: string;
}

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'throwawaymail.com',
  'getnada.com',
  'dispostable.com',
]);

const ROLE_PREFIXES = new Set([
  'info',
  'support',
  'sales',
  'admin',
  'office',
  'contact',
  'help',
  'noreply',
  'no-reply',
  'billing',
  'hello',
  'team',
]);

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

/**
 * Performs a raw TCP SMTP conversation (EHLO -> MAIL FROM -> RCPT TO) on port 25.
 * Includes a randomized probe to detect Catch-All domains.
 */
export async function probeSmtpMailbox(
  mxHost: string,
  targetEmail: string,
  timeoutMs = 2500,
  port = 25
): Promise<{
  connected: boolean;
  smtpCode?: number;
  isCatchAll: boolean;
  accepted: boolean;
  reason: string;
}> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let step = 0;
    let buffer = '';
    let settled = false;
    let targetCode: number | undefined;
    let targetAccepted = false;
    let isCatchAll = false;

    const domain = targetEmail.split('@')[1] || 'example.com';
    const randomProbeEmail = `nonexistent-probe-${Math.random().toString(36).slice(2, 10)}@${domain}`;

    const finish = (result: {
      connected: boolean;
      smtpCode?: number;
      isCatchAll: boolean;
      accepted: boolean;
      reason: string;
    }) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);

    socket.on('timeout', () => {
      finish({
        connected: step > 0,
        smtpCode: targetCode,
        isCatchAll: false,
        accepted: false,
        reason: 'smtp_timeout_or_port25_filtered',
      });
    });

    socket.on('error', (err) => {
      finish({
        connected: false,
        isCatchAll: false,
        accepted: false,
        reason: `smtp_socket_error:${err.message}`,
      });
    });

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line || /^\d{3}-/.test(line)) continue; // Wait for final multiline SMTP response
        const match = line.match(/^(\d{3})\s?(.*)$/);
        if (!match) continue;

        const code = parseInt(match[1], 10);

        if (step === 0 && code === 220) {
          step = 1;
          socket.write('EHLO verifier.ghostlead.local\r\n');
        } else if (step === 1 && code >= 200 && code < 300) {
          step = 2;
          socket.write('MAIL FROM:<verify@ghostlead.local>\r\n');
        } else if (step === 2 && code >= 200 && code < 300) {
          step = 3;
          socket.write(`RCPT TO:<${targetEmail}>\r\n`);
        } else if (step === 3) {
          targetCode = code;
          targetAccepted = code >= 200 && code < 300;
          if (!targetAccepted) {
            socket.write('QUIT\r\n');
            finish({
              connected: true,
              smtpCode: code,
              isCatchAll: false,
              accepted: false,
              reason: code >= 500 ? 'mailbox_rejected_550' : `smtp_temp_fail_${code}`,
            });
            return;
          }
          // Target accepted -> run Catch-All probe
          step = 4;
          socket.write(`RCPT TO:<${randomProbeEmail}>\r\n`);
        } else if (step === 4) {
          isCatchAll = code >= 200 && code < 300;
          socket.write('QUIT\r\n');
          finish({
            connected: true,
            smtpCode: targetCode,
            isCatchAll,
            accepted: true,
            reason: isCatchAll ? 'catch_all_domain_detected' : 'smtp_mailbox_verified',
          });
          return;
        } else {
          socket.write('QUIT\r\n');
          finish({
            connected: true,
            smtpCode: code,
            isCatchAll: false,
            accepted: false,
            reason: `smtp_unexpected_${code}`,
          });
          return;
        }
      }
    });

    socket.connect(port, mxHost);
  });
}

export async function verifyEmailDeep(
  rawEmail: string,
  options: { skipSmtpSocket?: boolean; timeoutMs?: number } = {}
): Promise<EmailVerificationResult> {
  const start = Date.now();
  const email = (rawEmail || '').trim().toLowerCase();

  if (!email || !EMAIL_REGEX.test(email)) {
    return {
      email,
      isValid: false,
      status: 'invalid_syntax',
      mxFound: false,
      smtpConnected: false,
      isCatchAll: false,
      isRoleBased: false,
      isDisposable: false,
      latencyMs: Date.now() - start,
      reason: 'invalid_format',
    };
  }

  const [localPart, domain] = email.split('@');
  const isRoleBased = ROLE_PREFIXES.has(localPart);
  const isDisposable = DISPOSABLE_DOMAINS.has(domain);

  if (isDisposable) {
    return {
      email,
      isValid: false,
      status: 'disposable',
      mxFound: false,
      smtpConnected: false,
      isCatchAll: false,
      isRoleBased,
      isDisposable: true,
      latencyMs: Date.now() - start,
      reason: 'disposable_domain_blocked',
    };
  }

  try {
    const mxRecords = await dns.promises.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return {
        email,
        isValid: false,
        status: 'undeliverable',
        mxFound: false,
        smtpConnected: false,
        isCatchAll: false,
        isRoleBased,
        isDisposable: false,
        latencyMs: Date.now() - start,
        reason: 'no_mx_records',
      };
    }

    const sortedMx = [...mxRecords].sort((a, b) => a.priority - b.priority);
    const primaryMx = sortedMx[0].exchange;

    if (options.skipSmtpSocket) {
      return {
        email,
        isValid: true,
        status: 'mx_only_port25_blocked',
        mxFound: true,
        mxHost: primaryMx,
        smtpConnected: false,
        isCatchAll: false,
        isRoleBased,
        isDisposable: false,
        latencyMs: Date.now() - start,
        reason: 'mx_record_verified',
      };
    }

    const smtp = await probeSmtpMailbox(primaryMx, email, options.timeoutMs ?? 2000);

    if (!smtp.connected) {
      // Port 25 outbound blocked on local/cloud ISP -> degrade gracefully to MX-verified
      return {
        email,
        isValid: true,
        status: 'mx_only_port25_blocked',
        mxFound: true,
        mxHost: primaryMx,
        smtpConnected: false,
        isCatchAll: false,
        isRoleBased,
        isDisposable: false,
        latencyMs: Date.now() - start,
        reason: smtp.reason,
      };
    }

    const status: VerificationStatus = !smtp.accepted
      ? 'undeliverable'
      : smtp.isCatchAll
      ? 'catch_all'
      : 'deliverable';

    return {
      email,
      isValid: smtp.accepted,
      status,
      mxFound: true,
      mxHost: primaryMx,
      smtpConnected: true,
      isCatchAll: smtp.isCatchAll,
      isRoleBased,
      isDisposable: false,
      smtpCode: smtp.smtpCode,
      latencyMs: Date.now() - start,
      reason: smtp.reason,
    };
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'dns_lookup_failed';
    return {
      email,
      isValid: false,
      status: 'undeliverable',
      mxFound: false,
      smtpConnected: false,
      isCatchAll: false,
      isRoleBased,
      isDisposable: false,
      latencyMs: Date.now() - start,
      reason: errorMessage,
    };
  }
}

// Backwards-compatible wrapper used by existing callers
export async function verifyEmailAddress(email: string): Promise<{
  email: string;
  isValid: boolean;
  mxFound: boolean;
  reason?: string;
}> {
  const res = await verifyEmailDeep(email, { skipSmtpSocket: true });
  return {
    email: res.email,
    isValid: res.isValid,
    mxFound: res.mxFound,
    reason: res.reason,
  };
}
