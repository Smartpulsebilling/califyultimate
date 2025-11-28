/**
 * CalifyUltimate - Main Server
 * AI-Powered Dialer SaaS Platform
 */

import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';

// Middleware
import { dbContext, disconnectDB } from './middleware/dbContext';

// Routes
import authRoutes from './routes/auth';
import sessionsRoutes from './routes/sessions';
import organizationRoutes from './routes/org';
import usersRoutes from './routes/users';
import numbersRoutes from './routes/numbers';
import billingRoutes from './routes/billing';
import campaignsRoutes from './routes/campaigns';
import superadminRoutes from './routes/superadmin';
import webhooksRoutes from './routes/webhooks';
import voiceRoutes from './routes/voice';
import contactsRoutes from './routes/contacts';
import conversationsRoutes from './routes/conversations';
import messagesRoutes from './routes/messages';

// Load environment variables
dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE
// ============================================

// Security
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate limiting (disabled in development to avoid 429 errors)
if (process.env.NODE_ENV === 'production') {
  const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'), // 1 minute
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '200'), // 200 requests per minute
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
      // Skip rate limiting for webhooks
      return req.path.includes('/webhooks');
    },
  });
  app.use('/api/', limiter);
  console.log('🔒 Rate limiting enabled (production mode): 200 req/min');
} else {
  console.log('⚠️  Rate limiting disabled (development mode)');
}

// Database context
app.use(dbContext);

// ============================================
// ROUTES
// ============================================

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'CalifyUltimate API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionsRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/numbers', numbersRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/campaigns', campaignsRoutes);
app.use('/api/superadmin', superadminRoutes);
app.use('/api/webhooks', webhooksRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/contacts', contactsRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/messages', messagesRoutes);

// 404 Handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// Error Handler
app.use((err: Error, _req: Request, res: Response, _next: any) => {
  console.error('Error:', err);

  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'development'
      ? err.message
      : 'Internal server error',
  });
});

// ============================================
// START SERVER
// ============================================

const server = app.listen(PORT, () => {
  console.log('');
  console.log('TPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPW');
  console.log('Q                                                        Q');
  console.log('Q              =� CalifyUltimate API                     Q');
  console.log('Q          AI-Powered Dialer SaaS Platform               Q');
  console.log('Q                                                        Q');
  console.log('ZPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPPP]');
  console.log('');
  console.log(` Server running on port ${PORT}`);
  console.log(` Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(` API URL: http://localhost:${PORT}`);
  console.log(` Health check: http://localhost:${PORT}/health`);
  console.log('');
});

// Graceful shutdown
const gracefulShutdown = async (signal: string) => {
  console.log(`\n${signal} received. Starting graceful shutdown...`);

  server.close(async () => {
    console.log('HTTP server closed');
    await disconnectDB();
    console.log('Shutdown complete');
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default app;

