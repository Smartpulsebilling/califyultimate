/**
 * Contacts API Routes
 * Handles contact management for Google Voice-style messaging
 */

import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * GET /api/contacts
 * List all contacts for organization (with optional search)
 */
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { search, limit = 50, offset = 0, favorite } = req.query;

    const where: any = { organizationId };

    // Search by name or phone number
    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { phoneNumber: { contains: search as string } },
        { email: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    // Filter by favorite
    if (favorite === 'true') {
      where.favorite = true;
    }

    const contacts = await req.db.contact.findMany({
      where,
      include: {
        conversations: {
          orderBy: { lastMessageAt: 'desc' },
          take: 1,
          include: {
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        _count: {
          select: {
            conversations: true,
            callSessions: true,
          },
        },
      },
      orderBy: [
        { favorite: 'desc' },
        { updatedAt: 'desc' },
      ],
      take: Number(limit),
      skip: Number(offset),
    });

    res.json({
      success: true,
      data: contacts,
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        total: await req.db.contact.count({ where }),
      },
    });
  } catch (error: any) {
    console.error('❌ Error listing contacts:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to list contacts',
      error: error.message,
    });
  }
});

/**
 * GET /api/contacts/search
 * Search contacts by query (name, phone, email)
 */
router.get('/search', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        message: 'Search query (q) is required',
      });
      return;
    }

    const contacts = await req.db.contact.findMany({
      where: {
        organizationId,
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { phoneNumber: { contains: q } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 20,
      orderBy: [
        { favorite: 'desc' },
        { name: 'asc' },
      ],
    });

    res.json({
      success: true,
      data: contacts,
    });
  } catch (error: any) {
    console.error('❌ Error searching contacts:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search contacts',
      error: error.message,
    });
  }
});

/**
 * GET /api/contacts/:id
 * Get contact details by ID
 */
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    const contact = await req.db.contact.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        conversations: {
          include: {
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        callSessions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        _count: {
          select: {
            conversations: true,
            callSessions: true,
          },
        },
      },
    });

    if (!contact) {
      res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
      return;
    }

    res.json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('❌ Error fetching contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch contact',
      error: error.message,
    });
  }
});

/**
 * POST /api/contacts
 * Create a new contact
 */
router.post('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const userId = req.user!.id;
    const { phoneNumber, name, email, avatar, notes, tags } = req.body;

    if (!phoneNumber) {
      res.status(400).json({
        success: false,
        message: 'Phone number is required',
      });
      return;
    }

    // Check if contact already exists
    const existing = await req.db.contact.findFirst({
      where: {
        organizationId,
        phoneNumber,
      },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        message: 'Contact with this phone number already exists',
        data: existing,
      });
      return;
    }

    const contact = await req.db.contact.create({
      data: {
        organizationId,
        createdById: userId,
        phoneNumber,
        name,
        email,
        avatar,
        notes,
        tags: tags || [],
      },
    });

    console.log(`✅ Contact created: ${contact.name || contact.phoneNumber} (${contact.id})`);

    res.status(201).json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('❌ Error creating contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create contact',
      error: error.message,
    });
  }
});

/**
 * PUT /api/contacts/:id
 * Update a contact
 */
router.put('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;
    const { name, email, avatar, notes, tags } = req.body;

    // Verify contact exists and belongs to organization
    const existing = await req.db.contact.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
      return;
    }

    const contact = await req.db.contact.update({
      where: { id },
      data: {
        name,
        email,
        avatar,
        notes,
        tags: tags !== undefined ? tags : existing.tags,
      },
    });

    console.log(`✅ Contact updated: ${contact.name || contact.phoneNumber} (${contact.id})`);

    res.json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('❌ Error updating contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update contact',
      error: error.message,
    });
  }
});

/**
 * DELETE /api/contacts/:id
 * Delete a contact
 */
router.delete('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify contact exists and belongs to organization
    const existing = await req.db.contact.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
      return;
    }

    await req.db.contact.delete({
      where: { id },
    });

    console.log(`✅ Contact deleted: ${existing.name || existing.phoneNumber} (${id})`);

    res.json({
      success: true,
      message: 'Contact deleted successfully',
    });
  } catch (error: any) {
    console.error('❌ Error deleting contact:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete contact',
      error: error.message,
    });
  }
});

/**
 * POST /api/contacts/:id/favorite
 * Toggle favorite status
 */
router.post('/:id/favorite', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify contact exists and belongs to organization
    const existing = await req.db.contact.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
      return;
    }

    const contact = await req.db.contact.update({
      where: { id },
      data: {
        favorite: !existing.favorite,
      },
    });

    console.log(`✅ Contact ${contact.favorite ? 'favorited' : 'unfavorited'}: ${contact.name || contact.phoneNumber}`);

    res.json({
      success: true,
      data: contact,
    });
  } catch (error: any) {
    console.error('❌ Error toggling favorite:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle favorite',
      error: error.message,
    });
  }
});

export default router;
