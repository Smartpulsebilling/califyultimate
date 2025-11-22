/**
 * CalifyUltimate - Audit Logging Utility
 * Tracks all important user and system actions
 */

import { PrismaClient, AuditAction } from '@prisma/client';
import { Request } from 'express';

interface AuditLogData {
  action: AuditAction;
  entityType: string;
  entityId: string;
  userId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

/**
 * Create an audit log entry
 */
export async function createAuditLog(
  db: PrismaClient,
  data: AuditLogData
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        userId: data.userId,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        metadata: data.metadata,
      },
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // Don't throw - audit logging should not break the application
  }
}

/**
 * Helper to extract IP address from request
 */
export function getClientIP(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress;
}

/**
 * Helper to log user actions
 */
export async function logUserAction(
  db: PrismaClient,
  req: Request,
  action: AuditAction,
  entityType: string,
  entityId: string,
  metadata?: Record<string, any>
): Promise<void> {
  await createAuditLog(db, {
    action,
    entityType,
    entityId,
    userId: req.user?.id,
    ipAddress: getClientIP(req),
    userAgent: req.headers['user-agent'],
    metadata,
  });
}

/**
 * Specific audit helpers
 */
export const audit = {
  userCreated: (db: PrismaClient, req: Request, userId: string) =>
    logUserAction(db, req, 'USER_CREATED', 'User', userId),

  userUpdated: (db: PrismaClient, req: Request, userId: string) =>
    logUserAction(db, req, 'USER_UPDATED', 'User', userId),

  userLogin: (db: PrismaClient, req: Request, userId: string) =>
    logUserAction(db, req, 'USER_LOGIN', 'User', userId),

  userLogout: (db: PrismaClient, req: Request, userId: string) =>
    logUserAction(db, req, 'USER_LOGOUT', 'User', userId),

  orgCreated: (db: PrismaClient, req: Request, orgId: string) =>
    logUserAction(db, req, 'ORG_CREATED', 'Organization', orgId),

  numberPurchased: (db: PrismaClient, req: Request, numberId: string) =>
    logUserAction(db, req, 'NUMBER_PURCHASED', 'PhoneNumber', numberId),

  callStarted: (db: PrismaClient, req: Request, sessionId: string) =>
    logUserAction(db, req, 'CALL_STARTED', 'CallSession', sessionId),

  callEnded: (db: PrismaClient, req: Request, sessionId: string, duration: number) =>
    logUserAction(db, req, 'CALL_ENDED', 'CallSession', sessionId, { duration }),

  campaignStarted: (db: PrismaClient, req: Request, campaignId: string) =>
    logUserAction(db, req, 'CAMPAIGN_STARTED', 'Campaign', campaignId),

  paymentSucceeded: (db: PrismaClient, req: Request, paymentId: string, amount: number) =>
    logUserAction(db, req, 'PAYMENT_SUCCEEDED', 'Payment', paymentId, { amount }),

  paymentFailed: (db: PrismaClient, req: Request, paymentId: string, reason: string) =>
    logUserAction(db, req, 'PAYMENT_FAILED', 'Payment', paymentId, { reason }),
};
