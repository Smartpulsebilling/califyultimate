/**
 * CalifyUltimate - Organization Routes
 * Admin console for managing organizations
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireOrgAdmin, requireOrganization } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);
router.use(requireOrganization);

// ============================================
// GET ORGANIZATION DASHBOARD
// ============================================

/**
 * GET /api/organizations/dashboard
 * Get organization dashboard with metrics
 */
router.get('/dashboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: {
        subscription: true,
        _count: {
          select: {
            users: true,
            phoneNumbers: true,
            callSessions: true,
            campaigns: true,
            leads: true,
          },
        },
      },
    });

    if (!org) {
      res.status(404).json({
        success: false,
        error: 'Organization not found',
      });
      return;
    }

    // Get recent activity
    const recentCalls = await req.db.callSession.findMany({
      where: { organizationId: org.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    // Get call stats for current month
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const monthStats = await req.db.callSession.aggregate({
      where: {
        organizationId: org.id,
        createdAt: { gte: startOfMonth },
      },
      _count: true,
      _sum: { duration: true },
    });

    res.json({
      success: true,
      data: {
        organization: {
          id: org.id,
          name: org.name,
          slug: org.slug,
          status: org.status,
          logoUrl: org.logoUrl,
          primaryColor: org.primaryColor,
        },
        subscription: org.subscription,
        counts: org._count,
        recentCalls,
        monthStats: {
          totalCalls: monthStats._count,
          totalMinutes: Math.ceil((monthStats._sum.duration || 0) / 60),
        },
      },
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dashboard',
    });
  }
});

// ============================================
// UPDATE ORGANIZATION SETTINGS
// ============================================

/**
 * PUT /api/organizations/settings
 * Update organization settings (admin only)
 */
router.put('/settings', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      name,
      logoUrl,
      primaryColor,
      contactEmail,
      contactPhone,
      address,
    } = req.body;

    const org = await req.db.organization.update({
      where: { id: req.user!.organizationId! },
      data: {
        name: name !== undefined ? name : undefined,
        logoUrl: logoUrl !== undefined ? logoUrl : undefined,
        primaryColor: primaryColor !== undefined ? primaryColor : undefined,
        contactEmail: contactEmail !== undefined ? contactEmail : undefined,
        contactPhone: contactPhone !== undefined ? contactPhone : undefined,
        address: address !== undefined ? address : undefined,
      },
    });

    res.json({
      success: true,
      data: { organization: org },
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update settings',
    });
  }
});

// ============================================
// LIST ORGANIZATION USERS
// ============================================

/**
 * GET /api/organizations/users
 * List all users in the organization
 */
router.get('/users', async (req: Request, res: Response): Promise<void> => {
  try {
    const users = await req.db.user.findMany({
      where: { organizationId: req.user!.organizationId! },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        assignedNumbers: {
          select: {
            id: true,
            phoneNumber: true,
            friendlyName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: { users },
    });
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch users',
    });
  }
});

// ============================================
// INVITE USER TO ORGANIZATION
// ============================================

/**
 * POST /api/organizations/users
 * Add a new user to the organization (admin only)
 */
router.post('/users', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, firstName, lastName, role = 'AGENT' } = req.body;

    if (!email || !firstName || !lastName) {
      res.status(400).json({
        success: false,
        error: 'Email, first name, and last name required',
      });
      return;
    }

    // Check subscription limits
    const org = await req.db.organization.findUnique({
      where: { id: req.user!.organizationId! },
      include: {
        subscription: true,
        _count: { select: { users: true } },
      },
    });

    if (org?.subscription) {
      if (org._count.users >= org.subscription.maxUsers) {
        res.status(403).json({
          success: false,
          error: 'User limit reached for current plan',
        });
        return;
      }
    }

    // Check if user already exists
    const existing = await req.db.user.findUnique({
      where: { email },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        error: 'Email already registered',
      });
      return;
    }

    // Create user with temporary password
    const bcrypt = require('bcryptjs');
    const tempPassword = Math.random().toString(36).slice(-8);
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const user = await req.db.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: role === 'ORG_ADMIN' ? 'ORG_ADMIN' : 'AGENT',
        organizationId: req.user!.organizationId!,
      },
    });

    // TODO: Send invitation email with temporary password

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
        tempPassword, // In production, only send via email
      },
    });
  } catch (error) {
    console.error('Add user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add user',
    });
  }
});

// ============================================
// REMOVE USER FROM ORGANIZATION
// ============================================

/**
 * DELETE /api/organizations/users/:userId
 * Remove a user from the organization (admin only)
 */
router.delete('/users/:userId', requireOrgAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;

    // Check if user exists and belongs to organization
    const user = await req.db.user.findFirst({
      where: {
        id: userId,
        organizationId: req.user!.organizationId!,
      },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      });
      return;
    }

    // Prevent deleting yourself
    if (user.id === req.user!.id) {
      res.status(400).json({
        success: false,
        error: 'Cannot delete your own account',
      });
      return;
    }

    // Soft delete by updating status
    await req.db.user.update({
      where: { id: userId },
      data: { status: 'DELETED' },
    });

    res.json({
      success: true,
      message: 'User removed successfully',
    });
  } catch (error) {
    console.error('Remove user error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to remove user',
    });
  }
});

export default router;
