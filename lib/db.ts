import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const connectionString = process.env.DATABASE_URL;

// Evaluates whether a valid, non-placeholder PostgreSQL database is available
export const isDbConfigured = Boolean(
  connectionString &&
  !connectionString.includes('your-supabase-project') &&
  !connectionString.includes('your-super-secret-password') &&
  !connectionString.includes('[YOUR-PASSWORD]') &&
  !connectionString.includes('password@db.') &&
  !connectionString.includes('dummy')
);

const getPrismaClient = (): PrismaClient => {
  if (!isDbConfigured || !connectionString) {
    // Return a safe dummy proxy so PrismaClient is never instantiated without valid credentials or adapter
    return new Proxy({} as PrismaClient, {
      get: (_target, prop) => {
        if (prop === '$connect' || prop === '$disconnect') {
          return () => Promise.resolve();
        }
        return new Proxy({}, {
          get: () => () => Promise.reject(new Error('Database not configured')),
        });
      },
    });
  }

  const isSslNeeded = connectionString.includes('supabase') || connectionString.includes('sslmode=');
  const pool = new pg.Pool({
    connectionString,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 30000,
    ssl: isSslNeeded ? { rejectUnauthorized: false } : undefined,
  });
  const adapter = new PrismaPg(pool);

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['error'] : ['error'],
  });
};

export const db =
  globalForPrisma.prisma ?? getPrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
