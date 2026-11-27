import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rateLimit } from 'express-rate-limit';
import { User as DefaultUser } from './models/User.js';
import { Event as DefaultEvent } from './models/Event.js';
import { Registration as DefaultRegistration } from './models/Registration.js';
import { Payment as DefaultPayment } from './models/Payment.js';
import { Ticket as DefaultTicket } from './models/Ticket.js';
import { createAuthRouter } from './routes/auth.js';
import { createEventRouters } from './routes/events.js';
import { createUploadRouter } from './routes/uploads.js';
import { createRegistrationRouter } from './routes/registrations.js';
import { createLocalUploadStorage } from './services/localUploadStorage.js';
import { createCloudinaryUploadStorage } from './services/cloudinaryUploadStorage.js';
import { createTicketRouter } from './routes/tickets.js';
import { createPaymentRouter } from './routes/payments.js';
import { errorHandler, notFound } from './middleware/errors.js';

export function createApp({ config, sessionStore, storage, models = {} }) {
  if (!config) throw new Error('Server config is required.');
  const User = models.User || DefaultUser;
  const Event = models.Event || DefaultEvent;
  const Registration = models.Registration || DefaultRegistration;
  const Payment = models.Payment || DefaultPayment;
  const Ticket = models.Ticket || DefaultTicket;

  const app = express();
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
  const webIndex = path.join(webDist, 'index.html');
  if (config.NODE_ENV === 'production' && !existsSync(webIndex)) throw new Error('Production frontend build is missing. Build apps/web before starting the production server.');
  app.disable('x-powered-by');
  if (config.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: { directives: {
      scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
      imgSrc: ["'self'", 'data:', 'https://res.cloudinary.com'],
    } },
  }));
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.setHeader('x-request-id', req.id);
    req.log = { error: (info) => console.error(JSON.stringify({ level: 'error', requestId: req.id, ...info })) };
    next();
  });

  const resolvedStorage = storage || (config.STORAGE_PROVIDER === 'cloudinary' ? createCloudinaryUploadStorage(config.CLOUDINARY_URL) : createLocalUploadStorage(config.UPLOAD_DIR));
  if (config.NODE_ENV === 'production' && config.STORAGE_PROVIDER !== 'cloudinary') throw new Error('Production requires Cloudinary image storage.');
  if (config.NODE_ENV === 'production' && !config.CLOUDINARY_URL && config.STORAGE_PROVIDER === 'cloudinary') throw new Error('Production Cloudinary credentials are required.');
  if (config.STORAGE_PROVIDER === 'local') app.use('/media', express.static(config.UPLOAD_DIR, {
    dotfiles: 'deny', index: false, fallthrough: false,
    setHeaders(res) { res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); res.setHeader('X-Content-Type-Options', 'nosniff'); },
  }));

  app.use('/api/v1/payments/webhooks/razorpay', express.raw({ type: 'application/json', limit: '256kb' }));
  app.use(express.json({ limit: '256kb', strict: true }));
  const store = sessionStore || MongoStore.create({ mongoUrl: config.MONGODB_URI, collectionName: 'sessions', touchAfter: 12 * 60 * 60 });
  app.use(session({
    name: 'passentry.sid', secret: config.SESSION_SECRET, store, resave: false, saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, secure: config.COOKIE_SECURE, sameSite: 'strict', path: '/', maxAge: config.SESSION_MAX_AGE_MS },
  }));

  app.get('/api/v1/health/live', (_req, res) => res.json({ data: { status: 'ok' }, error: null }));
  app.get('/api/v1/health/ready', (_req, res) => {
    const ready = User.db.readyState === 1;
    res.status(ready ? 200 : 503).json({ data: { status: ready ? 'ready' : 'not_ready' }, error: null });
  });

  const publicLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false });
  app.use('/api/v1', publicLimiter);
  app.use('/api/v1/auth', createAuthRouter({ User, config }));
  const { publicRouter, adminRouter } = createEventRouters({ Event, User, Registration, Ticket, config });
  app.use('/api/v1/events', publicRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/admin/uploads', createUploadRouter({ User, config, storage: resolvedStorage }));
  app.use('/api/v1/registrations', createRegistrationRouter({ User, Registration }));
  app.use('/api/v1/tickets', createTicketRouter({ User, Ticket, Event, config }));
  const paymentRouters = createPaymentRouter({ User, Event, Registration, Payment, Ticket, config });
  app.use('/api/v1/payments/webhooks/razorpay', paymentRouters.webhookRouter);
  app.use('/api/v1/payments', paymentRouters.router);

  if (config.NODE_ENV === 'production') {
    app.use(express.static(webDist, { dotfiles: 'deny', index: false, maxAge: '1y', immutable: true }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/media') || path.extname(req.path) || !req.accepts('html')) return next();
      return res.sendFile(webIndex, (error) => { if (error) next(error); });
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
