/**
 * Messages API Routes
 * Handles SMS/MMS sending and receiving for Google Voice-style messaging
 */

import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { twilioService } from '../services/twilioService';

const router = Router();

/**
 * POST /api/messages/send
 * Send an SMS/MMS message
 */
router.post('/send', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const userId = req.user!.id;
    const { conversationId, to, from, body, mediaUrls } = req.body;

    if (!to || !from || !body) {
      res.status(400).json({
        success: false,
        message: 'to, from, and body are required',
      });
      return;
    }

    // Validate E.164 phone number format
    const e164Regex = /^\+[1-9]\d{1,14}$/;
    if (!e164Regex.test(to)) {
      res.status(400).json({
        success: false,
        message: 'Invalid TO phone number format. Use E.164 format (e.g., +12025551234)',
      });
      return;
    }
    if (!e164Regex.test(from)) {
      res.status(400).json({
        success: false,
        message: 'Invalid FROM phone number format. Use E.164 format (e.g., +12025551234)',
      });
      return;
    }

    // Verify FROM number belongs to organization
    const fromNumber = await req.db.phoneNumber.findFirst({
      where: {
        phoneNumber: from,
        organizationId,
        smsEnabled: true,
      },
      include: {
        numberSubscription: true,
      },
    });

    if (!fromNumber) {
      res.status(400).json({
        success: false,
        message: 'FROM number not found or SMS not enabled',
      });
      return;
    }

    // Check if phone number is suspended due to payment failure
    if (fromNumber.status === 'SUSPENDED') {
      res.status(403).json({
        success: false,
        message: 'Phone number suspended - payment required. Please update your payment method.',
      });
      return;
    }

    // Check subscription status if exists
    if (fromNumber.numberSubscription?.status === 'SUSPENDED' ||
        fromNumber.numberSubscription?.status === 'CANCELLED') {
      res.status(403).json({
        success: false,
        message: 'Phone number subscription inactive. Please reactivate your subscription.',
      });
      return;
    }

    // Get or create contact for TO number (using upsert to prevent race conditions)
    let contact;
    try {
      contact = await req.db.contact.upsert({
        where: {
          organizationId_phoneNumber: {
            organizationId,
            phoneNumber: to,
          },
        },
        update: {}, // No updates needed, just return existing
        create: {
          organizationId,
          createdById: userId,
          phoneNumber: to,
        },
      });
    } catch (upsertError: any) {
      // Fallback to findFirst if upsert fails (e.g., unique constraint race)
      contact = await req.db.contact.findFirst({
        where: { organizationId, phoneNumber: to },
      });
      if (!contact) throw upsertError;
    }

    // Get or create conversation (using upsert to prevent race conditions)
    let conversation;
    if (conversationId) {
      conversation = await req.db.conversation.findFirst({
        where: { id: conversationId, organizationId },
      });
    } else {
      try {
        // Try to find existing first, then create if not found
        conversation = await req.db.conversation.findFirst({
          where: { contactId: contact.id, organizationId },
        });

        if (!conversation) {
          conversation = await req.db.conversation.create({
            data: {
              organizationId,
              contactId: contact.id,
            },
          });
          console.log(`✅ Auto-created conversation for ${contact.phoneNumber}`);
        }
      } catch (createError: any) {
        // Handle race condition - if create fails due to duplicate, fetch existing
        if (createError.code === 'P2002') {
          conversation = await req.db.conversation.findFirst({
            where: { contactId: contact.id, organizationId },
          });
        }
        if (!conversation) throw createError;
      }
    }

    // Final null check for conversation
    if (!conversation) {
      res.status(500).json({
        success: false,
        message: 'Failed to create or find conversation',
      });
      return;
    }

    // Send SMS via Twilio
    const twilioResponse = await twilioService.sendSMS({
      to,
      from,
      body,
      mediaUrls,
    });

    // Save message to database
    const message = await req.db.message.create({
      data: {
        organizationId,
        conversationId: conversation.id,
        phoneNumberId: fromNumber.id,
        sentById: userId,
        fromNumber: from,
        toNumber: to,
        body,
        mediaUrls: mediaUrls || [],
        direction: 'OUTBOUND',
        status: 'SENT',
        type: mediaUrls && mediaUrls.length > 0 ? 'MMS' : 'SMS',
        twilioSid: twilioResponse.messageSid,
        sentAt: new Date(),
      },
      include: {
        conversation: {
          include: {
            contact: true,
          },
        },
      },
    });

    // Update conversation
    await req.db.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: body.substring(0, 100),
      },
    });

    console.log(`✅ Message sent: ${message.id} (${from} → ${to})`);

    res.status(201).json({
      success: true,
      data: message,
    });
  } catch (error: any) {
    console.error('❌ Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
      error: error.message,
    });
  }
});

/**
 * GET /api/messages
 * Get messages filtered by conversation
 */
router.get('/', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { conversationId, limit = 100, offset = 0 } = req.query;

    if (!conversationId) {
      res.status(400).json({
        success: false,
        message: 'conversationId is required',
      });
      return;
    }

    // Verify conversation belongs to organization
    const conversation = await req.db.conversation.findFirst({
      where: {
        id: conversationId as string,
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

    const messages = await req.db.message.findMany({
      where: {
        conversationId: conversationId as string,
        organizationId, // Defense in depth - ensure messages belong to org
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: Number(limit),
      skip: Number(offset),
    });

    res.json({
      success: true,
      data: messages,
      pagination: {
        limit: Number(limit),
        offset: Number(offset),
        total: await req.db.message.count({
          where: { conversationId: conversationId as string, organizationId },
        }),
      },
    });
  } catch (error: any) {
    console.error('❌ Error fetching messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch messages',
      error: error.message,
    });
  }
});

/**
 * GET /api/messages/new
 * Get new messages since timestamp (for polling)
 */
router.get('/new', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { conversationId, since } = req.query;

    const where: any = { organizationId };

    if (conversationId) {
      where.conversationId = conversationId;
    }

    if (since) {
      where.createdAt = {
        gt: new Date(since as string),
      };
    }

    const messages = await req.db.message.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
      take: 50,
      include: {
        conversation: {
          include: {
            contact: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: messages,
    });
  } catch (error: any) {
    console.error('❌ Error fetching new messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch new messages',
      error: error.message,
    });
  }
});

/**
 * GET /api/messages/:id
 * Get single message by ID
 */
router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    const message = await req.db.message.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        conversation: {
          include: {
            contact: true,
          },
        },
      },
    });

    if (!message) {
      res.status(404).json({
        success: false,
        message: 'Message not found',
      });
      return;
    }

    res.json({
      success: true,
      data: message,
    });
  } catch (error: any) {
    console.error('❌ Error fetching message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch message',
      error: error.message,
    });
  }
});

/**
 * PATCH /api/messages/:id/read
 * Mark message as read
 */
router.patch('/:id/read', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify message exists and belongs to organization
    const existing = await req.db.message.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Message not found',
      });
      return;
    }

    const message = await req.db.message.update({
      where: { id },
      data: {
        readAt: new Date(),
      },
    });

    res.json({
      success: true,
      data: message,
    });
  } catch (error: any) {
    console.error('❌ Error marking message as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark message as read',
      error: error.message,
    });
  }
});

/**
 * DELETE /api/messages/:id
 * Delete a message
 */
router.delete('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = req.user!.organizationId!;
    const { id } = req.params;

    // Verify message exists and belongs to organization
    const existing = await req.db.message.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!existing) {
      res.status(404).json({
        success: false,
        message: 'Message not found',
      });
      return;
    }

    await req.db.message.delete({
      where: { id },
    });

    console.log(`✅ Message deleted: ${id}`);

    res.json({
      success: true,
      message: 'Message deleted successfully',
    });
  } catch (error: any) {
    console.error('❌ Error deleting message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete message',
      error: error.message,
    });
  }
});

/**
 * POST /api/webhooks/twilio/sms
 * Webhook for inbound SMS from Twilio
 */
router.post('/webhooks/twilio/sms', async (req: Request, res: Response): Promise<void> => {
  try {
    const { MessageSid, From, To, Body, NumMedia } = req.body;

    console.log('📩 [TWILIO] Inbound SMS received:');
    console.log('  From:', From);
    console.log('  To:', To);
    console.log('  Body:', Body);
    console.log('  Media:', NumMedia || 0);

    // Find the phone number to get organization
    const phoneNumber = await req.db.phoneNumber.findFirst({
      where: {
        phoneNumber: To,
      },
    });

    if (!phoneNumber) {
      console.error('❌ Phone number not found:', To);
      res.status(404).send('<Response></Response>');
      return;
    }

    const organizationId = phoneNumber.organizationId;

    // Get or create contact
    let contact = await req.db.contact.findFirst({
      where: {
        organizationId,
        phoneNumber: From,
      },
    });

    if (!contact) {
      // Create contact automatically from first user in org
      const firstUser = await req.db.user.findFirst({
        where: { organizationId },
      });

      if (!firstUser) {
        console.error('❌ No users found in organization to create contact');
        res.type('text/xml');
        res.send('<Response></Response>');
        return;
      }

      contact = await req.db.contact.create({
        data: {
          organizationId,
          createdById: firstUser.id,
          phoneNumber: From,
        },
      });
      console.log(`✅ Auto-created contact for ${From}`);
    }

    // Get or create conversation
    let conversation = await req.db.conversation.findFirst({
      where: {
        contactId: contact.id,
        organizationId,
      },
    });

    if (!conversation) {
      conversation = await req.db.conversation.create({
        data: {
          organizationId,
          contactId: contact.id,
        },
      });
      console.log(`✅ Auto-created conversation for ${From}`);
    }

    // Collect media URLs
    const mediaUrls: string[] = [];
    const numMedia = NumMedia ? parseInt(NumMedia, 10) : 0;
    if (!isNaN(numMedia) && numMedia > 0) {
      for (let i = 0; i < numMedia; i++) {
        const mediaUrl = req.body[`MediaUrl${i}`];
        if (mediaUrl) {
          mediaUrls.push(mediaUrl);
        }
      }
    }

    // Save inbound message
    const message = await req.db.message.create({
      data: {
        organizationId,
        conversationId: conversation.id,
        phoneNumberId: phoneNumber.id,
        fromNumber: From,
        toNumber: To,
        body: Body || '',
        mediaUrls,
        direction: 'INBOUND',
        status: 'RECEIVED',
        type: mediaUrls.length > 0 ? 'MMS' : 'SMS',
        twilioSid: MessageSid,
        sentAt: new Date(),
      },
    });

    // Update conversation
    await req.db.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageAt: new Date(),
        lastMessagePreview: Body ? Body.substring(0, 100) : '[Media]',
        unreadCount: { increment: 1 },
      },
    });

    console.log(`✅ Inbound message saved: ${message.id}`);

    // Respond with empty TwiML
    res.type('text/xml');
    res.send('<Response></Response>');
  } catch (error: any) {
    console.error('❌ Error processing inbound SMS:', error);
    res.type('text/xml');
    res.send('<Response></Response>');
  }
});

/**
 * POST /api/webhooks/twilio/sms-status
 * Webhook for SMS delivery status from Twilio
 */
router.post('/webhooks/twilio/sms-status', async (req: Request, res: Response): Promise<void> => {
  try {
    const { MessageSid, MessageStatus, ErrorCode } = req.body;

    console.log('📊 [TWILIO] SMS status update:');
    console.log('  SID:', MessageSid);
    console.log('  Status:', MessageStatus);

    // Find message by Twilio SID
    const message = await req.db.message.findFirst({
      where: {
        twilioSid: MessageSid,
      },
    });

    if (!message) {
      console.error('❌ Message not found:', MessageSid);
      res.sendStatus(200);
      return;
    }

    // Update message status - map Twilio status to our enum
    type DBMessageStatus = 'QUEUED' | 'SENT' | 'DELIVERED' | 'FAILED' | 'RECEIVED';
    const statusMap: Record<string, DBMessageStatus> = {
      queued: 'QUEUED',
      sent: 'SENT',
      sending: 'SENT', // Message is being sent
      delivered: 'DELIVERED',
      failed: 'FAILED',
      undelivered: 'FAILED',
      canceled: 'FAILED', // Message was canceled
      accepted: 'QUEUED', // Twilio accepted the message
      scheduled: 'QUEUED', // Message scheduled for delivery
      receiving: 'RECEIVED', // Incoming message being received
      received: 'RECEIVED', // Incoming message received
      read: 'DELIVERED', // Message was read (for supported channels)
    };

    // Get mapped status or log warning if unknown
    const mappedStatus: DBMessageStatus = statusMap[MessageStatus];
    if (!mappedStatus) {
      console.error(`⚠️  Unknown Twilio message status: ${MessageStatus}. Message ID: ${MessageSid}. Marking as FAILED.`);
    }

    await req.db.message.update({
      where: { id: message.id },
      data: {
        status: mappedStatus || 'FAILED',
        errorMessage: ErrorCode ? `Error ${ErrorCode}${!mappedStatus ? ` (Unknown status: ${MessageStatus})` : ''}` : (!mappedStatus ? `Unknown status: ${MessageStatus}` : undefined),
        deliveredAt: MessageStatus === 'delivered' ? new Date() : undefined,
      },
    });

    console.log(`✅ Message status updated: ${message.id} → ${mappedStatus || 'FAILED'} (Twilio: ${MessageStatus})`);

    res.sendStatus(200);
  } catch (error: any) {
    console.error('❌ Error processing SMS status:', error);
    res.sendStatus(200);
  }
});

export default router;
