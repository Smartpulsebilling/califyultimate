/**
 * CalifyUltimate - Database Context Middleware
 * Provides Prisma client instance to all route handlers
 */

import { PrismaClient } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';

// Initialize Prisma Client with logging
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development'
    ? ['query', 'info', 'warn', 'error']
    : ['error'],
});

// Extend Express Request type to include Prisma
declare global {
  namespace Express {
    interface Request {
      db: PrismaClient;
    }
  }
}

/**
 * Middleware to attach Prisma client to request object
 */
export const dbContext = (req: Request, _res: Response, next: NextFunction): void => {
  req.db = prisma;
  next();
};

/**
 * Graceful shutdown handler
 */
export const disconnectDB = async (): Promise<void> => {
  await prisma.$disconnect();
  console.log('Database connection closed');
};

// Export Prisma instance for use outside middleware
export default prisma;
