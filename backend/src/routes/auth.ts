/**
 * CalifyUltimate - Authentication Routes
 * Registration, Login, Token Refresh
 */

import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
// uuid not currently used but kept for future functionality
import { authenticate, generateToken, generateRefreshToken, verifyRefreshToken } from '../middleware/auth';
import { audit } from '../utils/audit';

const router = Router();

// ============================================
// REGISTER NEW ORGANIZATION
// ============================================

/**
 * POST /api/auth/register
 * Create new organization with admin user
 */
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      email,
      password,
      firstName,
      lastName,
      organizationName,
      contactEmail,
    } = req.body;

    // Validation
    if (!email || !password || !firstName || !lastName || !organizationName) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields',
      });
      return;
    }

    // Check if user already exists
    const existingUser = await req.db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      res.status(409).json({
        success: false,
        error: 'Email already registered',
      });
      return;
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Create organization slug
    const slug = organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    // Check slug uniqueness
    const existingOrg = await req.db.organization.findUnique({
      where: { slug },
    });

    if (existingOrg) {
      res.status(409).json({
        success: false,
        error: 'Organization name already taken',
      });
      return;
    }

    // Create subscription (FREE trial)
    const subscription = await req.db.subscription.create({
      data: {
        plan: 'FREE',
        status: 'TRIALING',
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
        maxUsers: 1,
        maxPhoneNumbers: 1,
        maxCallMinutes: 100,
        maxAICalls: 50,
      },
    });

    // Create organization
    const organization = await req.db.organization.create({
      data: {
        name: organizationName,
        slug,
        contactEmail: contactEmail || email,
        subscriptionId: subscription.id,
      },
    });

    // Create admin user
    const user = await req.db.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'ORG_ADMIN',
        organizationId: organization.id,
      },
    });

    // Generate tokens
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId || undefined,
    });

    const refreshToken = generateRefreshToken({
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId || undefined,
    });

    // Audit log
    await audit.userCreated(req.db, req, user.id);
    await audit.orgCreated(req.db, req, organization.id);

    res.status(201).json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        organization: {
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
        },
        subscription: {
          plan: subscription.plan,
          status: subscription.status,
          trialEndsAt: subscription.trialEndsAt,
        },
        token,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: 'Registration failed',
    });
  }
});

// ============================================
// LOGIN
// ============================================

/**
 * POST /api/auth/login
 * Authenticate user and return tokens
 */
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: 'Email and password required',
      });
      return;
    }

    // Find user
    const user = await req.db.user.findUnique({
      where: { email },
      include: {
        organization: {
          include: {
            subscription: true,
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
      return;
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);

    if (!isValidPassword) {
      res.status(401).json({
        success: false,
        error: 'Invalid credentials',
      });
      return;
    }

    // Check if user is active
    if (user.status !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        error: 'Account is suspended',
      });
      return;
    }

    // Check if organization is active
    if (user.organization && user.organization.status === 'SUSPENDED') {
      res.status(403).json({
        success: false,
        error: 'Organization is suspended',
      });
      return;
    }

    // Update last login
    await req.db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate tokens
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId || undefined,
    });

    const refreshToken = generateRefreshToken({
      id: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId || undefined,
    });

    // Audit log
    await audit.userLogin(req.db, req, user.id);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
        },
        organization: user.organization ? {
          id: user.organization.id,
          name: user.organization.name,
          slug: user.organization.slug,
          status: user.organization.status,
        } : null,
        subscription: user.organization?.subscription || null,
        token,
        refreshToken,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed',
    });
  }
});

// ============================================
// REFRESH TOKEN
// ============================================

/**
 * POST /api/auth/refresh
 * Get new access token using refresh token
 */
router.post('/refresh', async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      res.status(400).json({
        success: false,
        error: 'Refresh token required',
      });
      return;
    }

    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);

    // Generate new access token
    const token = generateToken({
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      organizationId: decoded.organizationId,
    });

    res.json({
      success: true,
      data: { token },
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      error: 'Invalid refresh token',
    });
  }
});

// ============================================
// LOGOUT
// ============================================

/**
 * POST /api/auth/logout
 * Logout user (client should discard tokens)
 */
router.post('/logout', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user) {
      await audit.userLogout(req.db, req, req.user.id);
    }

    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Logout failed',
    });
  }
});

// ============================================
// GET CURRENT USER
// ============================================

/**
 * GET /api/auth/me
 * Get current authenticated user details
 */
router.get('/me', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated',
      });
      return;
    }

    const user = await req.db.user.findUnique({
      where: { id: req.user.id },
      include: {
        organization: {
          include: {
            subscription: true,
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      });
      return;
    }

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          status: user.status,
          lastLoginAt: user.lastLoginAt,
        },
        organization: user.organization,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user',
    });
  }
});

export default router;
