// tests/unit/tools-enrichment-smtp.test.ts — Tests Deep SMTP Handshake (Tool A) & Waterfall APIs (Tool D)
import net from 'net';
import { verifyEmailDeep, probeSmtpMailbox } from '@/lib/scraper/smtp-verifier';
import { runWaterfallEnrichment } from '@/lib/enrichment/waterfall';

function startMockSmtpServer(mode: 'deliverable' | 'catch_all' | 'undeliverable'): Promise<{
  port: number;
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const server = net.createServer((socket) => {
      socket.on('error', () => {}); // Gracefully handle client socket teardown / ECONNRESET
      socket.write('220 mock.smtp.local ESMTP Ready\r\n');
      let buf = '';
      socket.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || '';
        for (const line of lines) {
          const upper = line.toUpperCase();
          if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
            socket.write('250 Hello\r\n');
          } else if (upper.startsWith('MAIL FROM')) {
            socket.write('250 OK\r\n');
          } else if (upper.startsWith('RCPT TO')) {
            if (mode === 'undeliverable') {
              socket.write('550 5.1.1 User unknown\r\n');
            } else if (mode === 'catch_all') {
              socket.write('250 Accepted\r\n');
            } else {
              // Deliverable mode: accept real user, reject random probe
              if (line.includes('nonexistent-probe-')) {
                socket.write('550 5.1.1 Probe rejected\r\n');
              } else {
                socket.write('250 Accepted\r\n');
              }
            }
          } else if (upper.startsWith('QUIT')) {
            socket.write('221 Bye\r\n');
            socket.end();
          }
        }
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as net.AddressInfo;
      resolve({
        port: addr.port,
        close: () => new Promise((res) => server.close(() => res())),
      });
    });
  });
}

export async function runToolsEnrichmentSmtpTests(): Promise<{ passed: number; failed: number }> {
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, desc: string) {
    if (condition) {
      console.log(`    ✓ [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`    ✗ [FAIL] ${desc}`);
      failed++;
    }
  }

  console.log('  ▶ Testing Tool A: RFC-5321 Deep SMTP & Catch-All Verifier...');

  const badSyntax = await verifyEmailDeep('not-an-email');
  assert(badSyntax.status === 'invalid_syntax' && !badSyntax.isValid, 'Rejects invalid email syntax');

  const disposable = await verifyEmailDeep('burner@mailinator.com');
  assert(disposable.status === 'disposable' && disposable.isDisposable, 'Blocks disposable burner domains');

  const roleCheck = await verifyEmailDeep('info@github.com', { skipSmtpSocket: true });
  assert(roleCheck.isRoleBased === true && roleCheck.mxFound === true, 'Flags role-based prefix + resolves live MX record');

  // Test real TCP SMTP handshake against local mock servers
  const deliverableServer = await startMockSmtpServer('deliverable');
  try {
    const res = await probeSmtpMailbox('127.0.0.1', 'sarah@apexdental.com', 1500, deliverableServer.port);
    assert(res.connected === true && res.accepted === true && res.isCatchAll === false, 'SMTP handshake verifies deliverable non-catch-all mailbox');
  } finally {
    await deliverableServer.close();
  }

  const catchAllServer = await startMockSmtpServer('catch_all');
  try {
    const res = await probeSmtpMailbox('127.0.0.1', 'sarah@catchall.com', 1500, catchAllServer.port);
    assert(res.connected === true && res.accepted === true && res.isCatchAll === true, 'SMTP catch-all probe detects catch-all domains');
  } finally {
    await catchAllServer.close();
  }

  const rejectServer = await startMockSmtpServer('undeliverable');
  try {
    const res = await probeSmtpMailbox('127.0.0.1', 'ghost@invalid.com', 1500, rejectServer.port);
    assert(res.connected === true && res.accepted === false && res.smtpCode === 550, 'SMTP handshake catches 550 User Unknown rejections');
  } finally {
    await rejectServer.close();
  }

  console.log('  ▶ Testing Tool D: Multi-Vendor Waterfall Enrichment...');

  // 1. Without API keys -> gracefully reports skipped_no_key across all 3 tiers
  const noKeyRes = await runWaterfallEnrichment({
    companyName: 'Apex Dental',
    domain: 'apexdental.com',
    skipSmtpSocket: true,
  });
  assert(noKeyRes.found === false && noKeyRes.trace.length === 3, 'Gracefully skips unconfigured waterfall providers');
  assert(noKeyRes.trace.every((t) => t.status === 'skipped_no_key'), 'Records skipped_no_key trace for all missing keys');

  // 2. Mocked fetch for Hunter.io hit short-circuiting Apollo & SerpApi
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request) => {
    const urlStr = url.toString();
    if (urlStr.includes('api.hunter.io')) {
      return new Response(
        JSON.stringify({
          data: {
            emails: [
              { value: 'dr.sarah@github.com', first_name: 'Sarah', last_name: 'Jenkins', position: 'Founder & Owner' },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    throw new Error(`Unexpected fetch to ${urlStr}`);
  }) as typeof fetch;

  try {
    const hunterHit = await runWaterfallEnrichment({
      companyName: 'GitHub Test Clinic',
      domain: 'github.com',
      keys: { hunterApiKey: 'test-hunter-key', apolloApiKey: 'test-apollo-key' },
      skipSmtpSocket: true,
    });
    assert(hunterHit.found === true && hunterHit.email === 'dr.sarah@github.com', 'Waterfall extracts executive email from Hunter.io');
    assert(hunterHit.sourceProvider === 'hunter_io', 'Records winning waterfall provider');
    assert(
      !hunterHit.trace.some((t) => t.provider === 'apollo_io'),
      'Short-circuits Apollo.io credits once Hunter.io hits'
    );
    assert(
      hunterHit.trace.some((t) => t.provider === 'smtp_handshake'),
      'Runs automatic SMTP verification on discovered waterfall email'
    );
  } finally {
    globalThis.fetch = origFetch;
  }

  return { passed, failed };
}
