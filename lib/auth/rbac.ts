// lib/auth/rbac.ts — Role-Based Access Control (RBAC) hierarchy & route guards
import { NextResponse } from 'next/server';

export type AppRole = 'viewer' | 'user' | 'moderator' | 'admin';

const ROLE_RANK: Record<AppRole, number> = {
  viewer: 0,
  user: 1,
  moderator: 2,
  admin: 3,
};

export function normalizeRole(role?: string | null): AppRole {
  const key = (role || 'user').toLowerCase();
  if (key === 'admin' || key === 'moderator' || key === 'user' || key === 'viewer') {
    return key;
  }
  return 'user';
}

export function hasRole(user: { role?: string | null } | null | undefined, minRole: AppRole): boolean {
  if (!user) return false;
  return ROLE_RANK[normalizeRole(user.role)] >= ROLE_RANK[minRole];
}

export function requireRoleResponse(
  user: { role?: string | null } | null | undefined,
  minRole: AppRole
): NextResponse | null {
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized: authentication required.' }, { status: 401 });
  }
  if (!hasRole(user, minRole)) {
    return NextResponse.json(
      { error: `Forbidden: requires ${minRole} role or higher.` },
      { status: 403 }
    );
  }
  return null;
}
