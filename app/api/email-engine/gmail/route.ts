// app/api/email-engine/gmail/route.ts — Gmail Account Integration API
import { NextResponse } from 'next/server';
import { getGmailConnection, saveGmailConnection, disconnectGmail } from '@/lib/store';
import { testGmailFullConnection } from '@/lib/email/gmail-client';
import { getAuthUser } from '@/lib/auth/jwt';

export async function GET(req: Request) {
  try {
    const user = await getAuthUser(req);
    const account = await getGmailConnection(user?.sub);

    if (!account || account.status === 'disconnected') {
      return NextResponse.json({
        success: true,
        connected: false,
        account: null,
      });
    }

    // Mask the password for frontend security
    const isOAuth = account.appPassword.startsWith('oauth:');
    const maskedPassword = isOAuth
      ? 'Google OAuth 2.0 (Active)'
      : account.appPassword
      ? `${account.appPassword.slice(0, 3)}•••••••••${account.appPassword.slice(-3)}`
      : '••••••••••••••••';

    return NextResponse.json({
      success: true,
      connected: true,
      account: {
        id: account.id,
        email: account.email,
        status: account.status,
        authMethod: isOAuth ? 'oauth' : 'smtp',
        maskedPassword,
        connectedAt: account.connectedAt,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to retrieve Gmail status' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthUser(req);
    const body = await req.json();

    const { email, appPassword } = body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'A valid Gmail address is required.' }, { status: 400 });
    }

    if (!appPassword || typeof appPassword !== 'string' || appPassword.trim().length < 8) {
      return NextResponse.json(
        {
          error:
            'A valid 16-character Google App Password is required. Generate one in your Google Account > Security > 2-Step Verification > App passwords.',
        },
        { status: 400 }
      );
    }

    // Verify SMTP connection (required for sending) and test IMAP
    const verifyResult = await testGmailFullConnection({
      user: email.trim(),
      pass: appPassword.trim(),
    });

    if (!verifyResult.smtpOk) {
      return NextResponse.json(
        {
          error: verifyResult.error || 'Authentication with Gmail SMTP failed. Ensure 2-Step Verification is ON and use a valid 16-character App Password.',
        },
        { status: 400 }
      );
    }

    // Save verified credentials
    const saved = await saveGmailConnection({
      email: email.trim(),
      appPassword: appPassword.trim(),
      userId: user?.sub,
    });

    return NextResponse.json({
      success: true,
      message: `Gmail account ${saved.email} verified and connected successfully! Campaigns will now dispatch directly through your Gmail inbox.`,
      account: {
        id: saved.id,
        email: saved.email,
        status: saved.status,
        connectedAt: saved.connectedAt,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to connect Gmail account' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getAuthUser(req);
    await disconnectGmail(user?.sub);

    return NextResponse.json({
      success: true,
      message: 'Gmail account disconnected from the email automation engine.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to disconnect Gmail' },
      { status: 500 }
    );
  }
}
