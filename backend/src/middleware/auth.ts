/**
 * CalifyUltimate - Authentication Middleware
 * JWT-based authentication and role-based access control
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';

interface JWTPayload {
  id: string;
  email: string;
  role: UserRole;
  organizationId?: string;
}

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * Verify JWT token and attach user to request
 */
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: 'No token provided',
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const decoded = jwt.verify(token, secret) as JWTPayload;

    // Attach user to request
    req.user = decoded;

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({
        success: false,
        error: 'Token expired',
      });
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: 'Invalid token',
      });
      return;
    }

    res.status(500).json({
      success: false,
      error: 'Authentication failed',
    });
  }
};

/**
 * Require specific role(s)
 */
export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
      });
      return;
    }

    next();
  };
};

/**
 * Require SuperAdmin role
 */
export const requireSuperAdmin = requireRole('SUPERADMIN');

/**
 * Require OrgAdmin or SuperAdmin role
 */
export const requireOrgAdmin = requireRole('ORG_ADMIN', 'SUPERADMIN');

/**
 * Ensure user belongs to the organization
 */
export const requireOrganization = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
    return;
  }

  // SuperAdmin can access any organization
  if (req.user.role === 'SUPERADMIN') {
    next();
    return;
  }

  // Check if user has an organization
  if (!req.user.organizationId) {
    res.status(403).json({
      success: false,
      error: 'No organization assigned',
    });
    return;
  }

  // Check if accessing own organization
  const orgId = req.params.orgId || req.body.organizationId;
  if (orgId && orgId !== req.user.organizationId) {
    res.status(403).json({
      success: false,
      error: 'Access denied to this organization',
    });
    return;
  }

  next();
};

/**
 * Generate JWT token
 */
export function generateToken(payload: JWTPayload, expiresIn?: string | number): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }

  // Use numeric seconds for expiresIn to satisfy newer @types/jsonwebtoken
  const expiration = expiresIn || process.env.JWT_EXPIRES_IN || '7d';
  const expiresInSeconds = typeof expiration === 'number' ? expiration :
    expiration === '7d' ? 7 * 24 * 60 * 60 :
    expiration === '30d' ? 30 * 24 * 60 * 60 :
    expiration === '1h' ? 60 * 60 :
    7 * 24 * 60 * 60; // Default 7 days

  return jwt.sign(payload as object, secret, { expiresIn: expiresInSeconds });
}

/**
 * Generate refresh token
 */
export function generateRefreshToken(payload: JWTPayload): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }

  // 30 days in seconds
  const expiresInSeconds = 30 * 24 * 60 * 60;

  return jwt.sign(payload as object, secret, { expiresIn: expiresInSeconds });
}

/**
 * Verify refresh token
 */
export function verifyRefreshToken(token: string): JWTPayload {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET not configured');
  }

  return jwt.verify(token, secret) as JWTPayload;
}
