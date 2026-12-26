import { NextRequest, NextResponse } from 'next/server';
import { Webhook } from 'svix';
import { db, isDbConfigured } from '@/lib/db';

interface ClerkEmail {
  id: string;
  email_address: string;
}

interface ClerkWebhookEvent {
  type: string;
  data: {
    id: string;
    email_addresses?: ClerkEmail[];
    primary_email_address_id?: string;
    first_name?: string | null;
    last_name?: string | null;
    public_metadata?: { role?: string; plan?: string };
    name?: string;
    slug?: string;
    organization?: { id: string };
    public_user_data?: { user_id: string };
    role?: string;
  };
}

function mapOrgRole(clerkRole?: string): string {
  if (clerkRole === 'org:admin') return 'agency_owner';
  if (clerkRole === 'org:viewer') return 'client_viewer';
  return 'campaign_manager';
}

export async function POST(req: NextRequest) {
  const secret = process.env.CLERK_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: 'CLERK_WEBHOOK_SECRET is not configured' },
      { status: 503 }
    );
  }

  const svixId = req.headers.get('svix-id');
  const svixTimestamp = req.headers.get('svix-timestamp');
  const svixSignature = req.headers.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: 'Missing Svix headers' }, { status: 400 });
  }

  const rawBody = await req.text();
  let evt: ClerkWebhookEvent;

  try {
    const wh = new Webhook(secret);
    evt = wh.verify(rawBody, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as unknown as ClerkWebhookEvent;
  } catch {
    return NextResponse.json({ error: 'Invalid Clerk webhook signature' }, { status: 401 });
  }

  if (!isDbConfigured) {
    return NextResponse.json({ received: true, synced: false, reason: 'db_unconfigured' });
  }

  try {
    const { type, data } = evt;

    if (type === 'user.created' || type === 'user.updated') {
      const primaryEmail =
        data.email_addresses?.find((e) => e.id === data.primary_email_address_id)
          ?.email_address || data.email_addresses?.[0]?.email_address;

      if (primaryEmail) {
        const fullName = [data.first_name, data.last_name].filter(Boolean).join(' ').trim();
        const role = data.public_metadata?.role === 'admin' ? 'admin' : 'user';
        const plan = data.public_metadata?.plan || 'free';

        await db.user.upsert({
          where: { id: data.id },
          update: {
            email: primaryEmail,
            ...(fullName ? { name: fullName } : {}),
            role,
            plan,
          },
          create: {
            id: data.id,
            email: primaryEmail,
            name: fullName || null,
            role,
            plan,
          },
        });
      }
    } else if (type === 'organization.created' && data.name) {
      const slug = (data.slug || data.id).toLowerCase();
      await db.organization.upsert({
        where: { id: data.id },
        update: { name: data.name, slug },
        create: { id: data.id, name: data.name, slug, plan: 'free' },
      });
    } else if (
      type === 'organizationMembership.created' &&
      data.organization?.id &&
      data.public_user_data?.user_id
    ) {
      await db.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: data.organization.id,
            userId: data.public_user_data.user_id,
          },
        },
        update: { role: mapOrgRole(data.role) },
        create: {
          organizationId: data.organization.id,
          userId: data.public_user_data.user_id,
          role: mapOrgRole(data.role),
        },
      });
    } else if (
      type === 'organizationMembership.deleted' &&
      data.organization?.id &&
      data.public_user_data?.user_id
    ) {
      await db.organizationMember.deleteMany({
        where: {
          organizationId: data.organization.id,
          userId: data.public_user_data.user_id,
        },
      });
    }

    return NextResponse.json({ received: true, synced: true, type });
  } catch (err) {
    console.error('[clerk-webhook] sync error:', err);
    return NextResponse.json({ error: 'Database sync failed' }, { status: 500 });
  }
}
