import { PrismaClient } from '@prisma/client';

// Singleton pattern to prevent multiple instances
const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: process.env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn'],
  errorFormat: 'minimal',
  // Connection pool management is handled by DATABASE_URL parameters
  // ?connection_limit=5&pool_timeout=20&connect_timeout=10
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;