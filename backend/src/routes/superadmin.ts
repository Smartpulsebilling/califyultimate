/**
 * CalifyUltimate - SuperAdmin Routes
 * Platform-wide management and analytics
 */

import { Router, Request, Response } from 'express';
import { authenticate, requireSuperAdmin } from '../middleware/auth';

const router = Router();

// All routes require superadmin authentication
router.use(authenticate);
router.use(requireSuperAdmin);

// ============================================
// PLATFORM DASHBOARD
// ============================================

/**
 * GET /api/superadmin/dashboard
 * Get platform-wide statistics
 */
router.get('/dashboard', async (req: Request, res: Response): Promise<void> => {
  try {
    const [
      totalOrganizations,
      activeOrganizations,
      totalUsers,
      totalCallSessions,
      totalRevenue,
    ] = await Promise.all([
      req.db.organization.count(),
      req.db.organization.count({ where: { status: 'ACTIVE' } }),
      req.db.user.count(),
      req.db.callSession.count(),
      req.db.payment.aggregate({
        where: { status: 'SUCCEEDED' },
        _sum: { amount: true },
      }),
    ]);

    // Get growth metrics (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [newOrgs, newUsers, newCalls] = await Promise.all([
      req.db.organization.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      req.db.user.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      req.db.callSession.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
    ]);

    res.json({
      success: true,
      data: {
        overview: {
          totalOrganizations,
          activeOrganizations,
          totalUsers,
          totalCallSessions,
          totalRevenue: totalRevenue._sum.amount || 0,
        },
        growth: {
          newOrganizations: newOrgs,
          newUsers,
          newCalls,
        },
      },
    });
  } catch (error) {
    console.error('SuperAdmin dashboard error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch dashboard',
    });
  }
});

// ============================================
// LIST ALL ORGANIZATIONS
// ============================================

/**
 * GET /api/superadmin/organizations
 * List all organizations with filters
 */
router.get('/organizations', async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, plan, limit = '50', offset = '0', search } = req.query;

    // Safely parse pagination params with bounds
    const parsedLimit = Math.min(Math.max(1, parseInt(limit as string) || 50), 100);
    const parsedOffset = Math.max(0, parseInt(offset as string) || 0);

    const where: any = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { contactEmail: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    const orgs = await req.db.organization.findMany({
      where,
      include: {
        subscription: true,
        _count: {
          select: {
            users: true,
            phoneNumbers: true,
            callSessions: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: parsedLimit,
      skip: parsedOffset,
    });

    const total = await req.db.organization.count({ where });

    // Filter by plan if specified
    let filteredOrgs = orgs;
    if (plan) {
      filteredOrgs = orgs.filter((org) => org.subscription?.plan === plan);
    }

    res.json({
      success: true,
      data: {
        organizations: filteredOrgs,
        pagination: {
          total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
        },
      },
    });
  } catch (error) {
    console.error('List organizations error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch organizations',
    });
  }
});

// ============================================
// GET ORGANIZATION DETAILS
// ============================================

/**
 * GET /api/superadmin/organizations/:id
 * Get detailed organization information
 */
router.get('/organizations/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const org = await req.db.organization.findUnique({
      where: { id },
      include: {
        subscription: true,
        users: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            status: true,
            lastLoginAt: true,
          },
        },
        phoneNumbers: true,
        _count: {
          select: {
            callSessions: true,
            campaigns: true,
            leads: true,
            payments: true,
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

    // Get revenue for this org
    const revenue = await req.db.payment.aggregate({
      where: {
        organizationId: id,
        status: 'SUCCEEDED',
      },
      _sum: { amount: true },
    });

    res.json({
      success: true,
      data: {
        organization: org,
        revenue: revenue._sum.amount || 0,
      },
    });
  } catch (error) {
    console.error('Get organization error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch organization',
    });
  }
});

// ============================================
// SUSPEND ORGANIZATION
// ============================================

/**
 * POST /api/superadmin/organizations/:id/suspend
 * Suspend an organization
 */
router.post('/organizations/:id/suspend', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const org = await req.db.organization.update({
      where: { id },
      data: { status: 'SUSPENDED' },
    });

    // TODO: Send notification email to organization admin

    res.json({
      success: true,
      data: { organization: org },
      message: `Organization suspended${reason ? `: ${reason}` : ''}`,
    });
  } catch (error) {
    console.error('Suspend organization error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to suspend organization',
    });
  }
});

// ============================================
// REACTIVATE ORGANIZATION
// ============================================

/**
 * POST /api/superadmin/organizations/:id/reactivate
 * Reactivate a suspended organization
 */
router.post('/organizations/:id/reactivate', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const org = await req.db.organization.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    res.json({
      success: true,
      data: { organization: org },
    });
  } catch (error) {
    console.error('Reactivate organization error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reactivate organization',
    });
  }
});

// ============================================
// PLATFORM ANALYTICS
// ============================================

/**
 * GET /api/superadmin/analytics
 * Get platform-wide analytics
 */
router.get('/analytics', async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    // Subscription distribution
    const subscriptionStats = await req.db.subscription.groupBy({
      by: ['plan', 'status'],
      _count: true,
    });

    // Call type distribution
    const callTypeStats = await req.db.callSession.groupBy({
      by: ['type', 'status'],
      where,
      _count: true,
    });

    // Top organizations by call volume
    const topOrgsByCalls = await req.db.callSession.groupBy({
      by: ['organizationId'],
      _count: true,
      orderBy: { _count: { organizationId: 'desc' } },
      take: 10,
    });

    const orgDetails = await req.db.organization.findMany({
      where: {
        id: { in: topOrgsByCalls.map((o) => o.organizationId) },
      },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    const topOrgs = topOrgsByCalls.map((stat) => ({
      organization: orgDetails.find((o) => o.id === stat.organizationId),
      callCount: stat._count,
    }));

    res.json({
      success: true,
      data: {
        subscriptionStats,
        callTypeStats,
        topOrganizations: topOrgs,
      },
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics',
    });
  }
});

// ============================================
// REVENUE REPORT
// ============================================

/**
 * GET /api/superadmin/revenue
 * Get revenue metrics and trends
 */
router.get('/revenue', async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    const where: any = {
      status: 'SUCCEEDED',
    };

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    // Total revenue
    const totalRevenue = await req.db.payment.aggregate({
      where,
      _sum: { amount: true },
      _count: true,
    });

    // Revenue by subscription plan
    const revenueByPlan = await req.db.payment.groupBy({
      by: ['subscriptionId'],
      where,
      _sum: { amount: true },
      _count: true,
    });

    // Get subscription details
    const subscriptions = await req.db.subscription.findMany({
      where: {
        id: { in: revenueByPlan.map((r) => r.subscriptionId) },
      },
      select: {
        id: true,
        plan: true,
      },
    });

    const revenueWithPlans = revenueByPlan.map((rev) => ({
      plan: subscriptions.find((s) => s.id === rev.subscriptionId)?.plan,
      revenue: rev._sum.amount || 0,
      transactions: rev._count,
    }));

    // Monthly recurring revenue (MRR)
    const activeSubscriptions = await req.db.subscription.findMany({
      where: { status: 'ACTIVE' },
      select: { pricePerMonth: true },
    });

    const mrr = activeSubscriptions.reduce(
      (sum, sub) => {
        const price = sub.pricePerMonth ? parseFloat(sub.pricePerMonth.toString()) : 0;
        return sum + (isNaN(price) ? 0 : price);
      },
      0
    );

    res.json({
      success: true,
      data: {
        totalRevenue: totalRevenue._sum.amount || 0,
        totalTransactions: totalRevenue._count,
        revenueByPlan: revenueWithPlans,
        mrr,
        activeSubscriptions: activeSubscriptions.length,
      },
    });
  } catch (error) {
    console.error('Revenue report error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch revenue data',
    });
  }
});

// ============================================
// SYSTEM HEALTH
// ============================================

/**
 * GET /api/superadmin/health
 * Get system health metrics
 */
router.get('/health', async (req: Request, res: Response): Promise<void> => {
  try {
    // Database connection test
    await req.db.$queryRaw`SELECT 1`;

    // Get recent errors (if you have error logging)
    const recentFailedCalls = await req.db.callSession.count({
      where: {
        status: 'FAILED',
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
        },
      },
    });

    const recentFailedPayments = await req.db.payment.count({
      where: {
        status: 'FAILED',
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
        },
      },
    });

    res.json({
      success: true,
      data: {
        database: 'healthy',
        recentFailedCalls,
        recentFailedPayments,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'System health check failed',
    });
  }
});

export default router;
