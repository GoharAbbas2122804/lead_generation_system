import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const getPrismaClient = (): PrismaClient => {
  const connectionString = process.env.DATABASE_URL;
  const isPlaceholder = !connectionString || connectionString.includes('your-supabase-project') || connectionString.includes('password@db.');
  const pool = new pg.Pool({
    connectionString: isPlaceholder ? 'postgresql://postgres:postgres@127.0.0.1:5432/dummy' : connectionString,
    connectionTimeoutMillis: 1500,
    idleTimeoutMillis: 5000,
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
