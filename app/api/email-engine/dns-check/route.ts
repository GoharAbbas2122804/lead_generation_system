// app/api/email-engine/dns-check/route.ts — Authenticated Live DNS Audit Endpoint
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import {
  auditDomainDns,
  isValidAuditDomain,
  isValidDkimSelector,
} from '@/lib/email/dns-auditor';

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication required to run DNS deliverability checks.' },
        { status: 401 }
      );
    }

    let body: { domain?: unknown; dkimSelector?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (typeof body?.domain !== 'string' || !isValidAuditDomain(body.domain)) {
      return NextResponse.json(
        { error: 'Invalid domain name. Provide a valid public hostname (e.g., mail.company.io).' },
        { status: 400 }
      );
    }

    let dkimSelector: string | undefined;
    if (body.dkimSelector !== undefined && body.dkimSelector !== null && body.dkimSelector !== '') {
      if (typeof body.dkimSelector !== 'string' || !isValidDkimSelector(body.dkimSelector)) {
        return NextResponse.json(
          { error: 'Invalid DKIM selector. Use alphanumeric label characters only.' },
          { status: 400 }
        );
      }
      dkimSelector = body.dkimSelector;
    }

    const report = await auditDomainDns(body.domain, dkimSelector);

    return NextResponse.json({
      success: true,
      ...report,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to audit domain DNS' },
      { status: 500 }
    );
  }
}
