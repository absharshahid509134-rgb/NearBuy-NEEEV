import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __stillFormPrisma: PrismaClient | undefined;
}

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  // The `prisma-client` generator is TypeScript/wasm based (no Rust engine
  // binary download) and talks to Postgres through the pg driver adapter.
  // Creating the client never opens a connection — queries do, lazily.
  const adapter = new PrismaPg(connectionString ? { connectionString } : {});
  return new PrismaClient({ adapter });
}

/** Lazily-created singleton. Importing this module never touches the DB. */
export const prisma: PrismaClient =
  globalThis.__stillFormPrisma ?? createClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__stillFormPrisma = prisma;
}
