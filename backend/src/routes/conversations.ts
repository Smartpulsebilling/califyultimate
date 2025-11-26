/**
 * Conversations API Routes
 * Handles conversation threading and timeline for Google Voice-style messaging
 */

import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * GET /api/conversations
 * List all conversations (sorted by recent activity)
 */
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { limit = 50, offset = 0, archived = 'false' } = req.query;

    const conversations = await req.db.conversation.findMany({
      where: {
        organizationId,
        archived: archived === 'true',
      },
      include: {
        contact: {
          select: {
            id: true,
            phoneNumber: true,
            name: true,
            email: true,
            avatar: true,
            favorite: true,
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            body: true,
            direction: true,
            createdAt: true,
            readAt: true,
          },
        },
        _count: {
          select: {
            messages: true,
            callSessions: true,
          },
        },
      },
      orderBy: {
        lastMessageAt: 'desc',
      },
      take: Number(limit),
      skip: Number(offset),
    });

    res.json({
      success: true,
      data: conversations,
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        total: await req.db.conversation.count({
          where: {
            organizationId,
            archived: archived === 'true',
          },
        }),
      },
    });
  } catch (error: any) {
    console.error('❌ Error listing conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to list conversations',
      error: error.message,
    });
  }
});

/**
 * GET /api/conversations/search
 * Search conversations by contact name or phone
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

    const conversations = await req.db.conversation.findMany({
      where: {
        organizationId,
        archived: false,
        contact: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { phoneNumber: { contains: q } },
          ],
        },
      },
      include: {
        contact: true,
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            messages: true,
            callSessions: true,
          },
        },
      },
      orderBy: {
        lastMessageAt: 'desc',
      },
      take: 20,
    });

    res.json({
      success: true,
      data: conversations,
    });
  } catch (error: any) {
    console.error('❌ Error searching conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search conversations',
      error: error.message,
    });
  }
});

/**
 * GET /api/conversations/:id
 * Get conversation with full timeline (messages + calls)
 */
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;
    const { includeCallEvents = 'true', limit = 100 } = req.query;

    const conversation = await req.db.conversation.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        contact: true,
        messages: {
          orderBy: { createdAt: 'asc' },
          take: Number(limit),
        },
        callSessions: includeCallEvents === 'true' ? {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            type: true,
            direction: true,
            status: true,
            disposition: true,
            duration: true,
            recordingUrl: true,
            voicemailDetected: true,
            createdAt: true,
            startedAt: true,
            endedAt: true,
          },
        } : false,
        _count: {
          select: {
            messages: true,
            callSessions: true,
          },
        },
      },
    });

    if (!conversation) {
      res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
      return;
    }

    // Build unified timeline (messages + calls sorted chronologically)
    const timeline: any[] = [];

    // Add messages
    conversation.messages.forEach(msg => {
      timeline.push({
        type: 'message',
        id: msg.id,
        timestamp: msg.createdAt,
        data: msg,
      });
    });

    // Add call events if requested
    if (includeCallEvents === 'true' && conversation.callSessions) {
      (conversation.callSessions as any[]).forEach(call => {
        timeline.push({
          type: 'call',
          id: call.id,
          timestamp: call.createdAt,
          data: call,
        });
      });
    }

    // Sort by timestamp
    timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    res.json({
      success: true,
      data: {
        ...conversation,
        timeline,
      },
    });
  } catch (error: any) {
    console.error('❌ Error fetching conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch conversation',
      error: error.message,
    });
  }
});

/**
 * POST /api/conversations
 * Create a new conversation with a contact
 */
router.post('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { contactId } = req.body;

    if (!contactId) {
      res.status(400).json({
        success: false,
        message: 'Contact ID is required',
      });
      return;
    }

    // Verify contact exists and belongs to organization
    const contact = await req.db.contact.findFirst({
      where: {
        id: contactId,
        organizationId,
      },
    });

    if (!contact) {
      res.status(404).json({
        success: false,
        message: 'Contact not found',
      });
      return;
    }

    // Check if conversation already exists
    const existing = await req.db.conversation.findFirst({
      where: {
        contactId,
        organizationId,
      },
    });

    if (existing) {
      res.status(200).json({
        success: true,
        data: existing,
        message: 'Conversation already exists',
      });
      return;
    }

    const conversation = await req.db.conversation.create({
      data: {
        organizationId,
        contactId,
      },
      include: {
        contact: true,
      },
    });

    console.log(`✅ Conversation created with ${contact.name || contact.phoneNumber} (${conversation.id})`);

    res.status(201).json({
      success: true,
      data: conversation,
    });
  } catch (error: any) {
    console.error('❌ Error creating conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create conversation',
      error: error.message,
    });
  }
});

/**
 * PUT /api/conversations/:id/read
 * Mark all messages in conversation as read
 */
router.put('/:id/read', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify conversation exists and belongs to organization
    const conversation = await req.db.conversation.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!conversation) {
      res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
      return;
    }

    // Mark all unread messages as read
    await req.db.message.updateMany({
      where: {
        conversationId: id,
        readAt: null,
      },
      data: {
        readAt: new Date(),
      },
    });

    // Reset unread count
    const updated = await req.db.conversation.update({
      where: { id },
      data: {
        unreadCount: 0,
      },
    });

    console.log(`✅ Marked conversation ${id} as read`);

    res.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    console.error('❌ Error marking conversation as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark conversation as read',
      error: error.message,
    });
  }
});

/**
 * DELETE /api/conversations/:id
 * Archive a conversation
 */
router.delete('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify conversation exists and belongs to organization
    const conversation = await req.db.conversation.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!conversation) {
      res.status(404).json({
        success: false,
        message: 'Conversation not found',
      });
      return;
    }

    const updated = await req.db.conversation.update({
      where: { id },
      data: {
        archived: true,
      },
    });

    console.log(`✅ Conversation ${id} archived`);

    res.json({
      success: true,
      data: updated,
      message: 'Conversation archived successfully',
    });
  } catch (error: any) {
    console.error('❌ Error archiving conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to archive conversation',
      error: error.message,
    });
  }
});

export default router;
