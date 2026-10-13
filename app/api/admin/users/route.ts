import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth/jwt';
import { getAllUsers } from '@/lib/store';

export async function GET(req: Request) {
  try {
    const authUser = await getAuthUser(req);
    if (!authUser || authUser.role !== 'admin') {
      return NextResponse.json(
        { error: 'Forbidden: Administrator credentials required.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').toLowerCase().trim();
    const roleFilter = searchParams.get('role');

    let users = await getAllUsers();

    if (search) {
      users = users.filter(
        (u) =>
          u.name.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search) ||
          (u.company && u.company.toLowerCase().includes(search))
      );
    }

    if (roleFilter && (roleFilter === 'admin' || roleFilter === 'user')) {
      users = users.filter((u) => u.role === roleFilter);
    }

    return NextResponse.json({
      success: true,
      users,
      total: users.length,
    });
  } catch (error: any) {
    console.error('[API Admin Users Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to list platform users.' },
      { status: 500 }
    );
  }
}
