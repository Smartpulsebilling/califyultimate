/**
 * CalifyUltimate - User Routes
 * User profile and management
 */

import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============================================
// GET USER PROFILE
// ============================================

/**
 * GET /api/users/profile
 * Get current user profile
 */
router.get('/profile', async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await req.db.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        organization: {
          select: {
            id: true,
            name: true,
            slug: true,
            status: true,
          },
        },
        assignedNumbers: {
          select: {
            id: true,
            phoneNumber: true,
            friendlyName: true,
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
      data: { user },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch profile',
    });
  }
});

// ============================================
// UPDATE USER PROFILE
// ============================================

/**
 * PUT /api/users/profile
 * Update current user profile
 */
router.put('/profile', async (req: Request, res: Response): Promise<void> => {
  try {
    const { firstName, lastName } = req.body;

    const user = await req.db.user.update({
      where: { id: req.user!.id },
      data: {
        firstName: firstName !== undefined ? firstName : undefined,
        lastName: lastName !== undefined ? lastName : undefined,
      },
    });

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
      },
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update profile',
    });
  }
});

// ============================================
// CHANGE PASSWORD
// ============================================

/**
 * POST /api/users/change-password
 * Change user password
 */
router.post('/change-password', async (req: Request, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({
        success: false,
        error: 'Current and new password required',
      });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters',
      });
      return;
    }

    // Get user with password
    const user = await req.db.user.findUnique({
      where: { id: req.user!.id },
    });

    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      });
      return;
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!isValid) {
      res.status(401).json({
        success: false,
        error: 'Current password is incorrect',
      });
      return;
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update password
    await req.db.user.update({
      where: { id: req.user!.id },
      data: { passwordHash },
    });

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to change password',
    });
  }
});

// ============================================
// GET USER PERMISSIONS
// ============================================

/**
 * GET /api/users/permissions
 * Get current user's permissions and access levels
 */
router.get('/permissions', async (req: Request, res: Response): Promise<void> => {
  try {
    const permissions = {
      canManageCalls: true,
      canManageUsers: ['ORG_ADMIN', 'SUPERADMIN'].includes(req.user!.role),
      canManageOrganization: ['ORG_ADMIN', 'SUPERADMIN'].includes(req.user!.role),
      canManageNumbers: ['ORG_ADMIN', 'SUPERADMIN'].includes(req.user!.role),
      canManageBilling: ['ORG_ADMIN', 'SUPERADMIN'].includes(req.user!.role),
      canManageCampaigns: ['ORG_ADMIN', 'SUPERADMIN'].includes(req.user!.role),
      canAccessSuperAdmin: req.user!.role === 'SUPERADMIN',
      canMakeAICalls: true,
      canMakeManualCalls: true,
    };

    res.json({
      success: true,
      data: { permissions },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch permissions',
    });
  }
});

export default router;
