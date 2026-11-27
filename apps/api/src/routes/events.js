import { Router } from 'express';
import { AppError } from '../lib/AppError.js';
import { requireAuth, requireCsrf, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { eventCreateSchema, eventListQuerySchema, eventParamsSchema, eventSlugParamsSchema, eventUpdateSchema, registrationListQuerySchema } from '../validation/schemas.js';
import { createTicketToken, encryptTicketToken, hashTicketToken } from '../services/ticketTokens.js';

function eventView(event) {
  return {
    id: String(event._id), title: event.title, slug: event.slug, category: event.category,
    description: event.description, venue: event.venue, startsAt: event.startsAt, endsAt: event.endsAt,
    timezone: event.timezone, registrationOpensAt: event.registrationOpensAt,
    registrationClosesAt: event.registrationClosesAt, capacity: event.capacity,
    reservedCount: event.reservedCount, confirmedCount: event.confirmedCount,
    availableCount: Math.max(0, event.capacity - event.reservedCount - event.confirmedCount),
    priceMinor: event.priceMinor, currency: event.currency, image: event.image,
    status: event.status, createdAt: event.createdAt, updatedAt: event.updatedAt,
  };
}

function slugFromTitle(title) {
  const slug = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90).replace(/-+$/g, '');
  if (!slug) throw new AppError(400, 'INVALID_TITLE', 'The event title cannot be converted to a URL slug.');
  return slug;
}

function validateEventDates(event) {
  if (event.endsAt <= event.startsAt) throw new AppError(400, 'INVALID_EVENT_DATES', 'End time must be after start time.');
  if (event.registrationOpensAt && event.registrationClosesAt && event.registrationClosesAt <= event.registrationOpensAt) {
    throw new AppError(400, 'INVALID_REGISTRATION_DATES', 'Registration close must be after it opens.');
  }
}

export function createEventRouters({ Event, User, Registration, Ticket, config }) {
  const publicRouter = Router();
  const adminRouter = Router();
  const admin = [requireAuth(User), requireRole('admin')];
  const csrf = requireCsrf(config);

  publicRouter.post('/:slug/register', requireAuth(User), requireRole('student'), csrf, validate(eventSlugParamsSchema, 'params'), async (req, res) => {
    const session = await Event.startSession();
    let registration;
    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const event = await Event.findOne({ slug: req.params.slug, status: 'published' }).session(session);
        if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
        if (event.priceMinor > 0) throw new AppError(409, 'PAYMENT_REQUIRED', 'Continue through secure payment checkout to register for this paid event.');
        if (event.startsAt <= now || (event.registrationOpensAt && event.registrationOpensAt > now) || (event.registrationClosesAt && event.registrationClosesAt <= now)) {
          throw new AppError(409, 'REGISTRATION_CLOSED', 'Registration is not open for this event.');
        }
        const capacityAvailable = await Event.findOneAndUpdate(
          { _id: event._id, status: 'published', $expr: { $lt: [{ $add: ['$reservedCount', '$confirmedCount'] }, '$capacity'] } },
          { $inc: { confirmedCount: 1 } }, { returnDocument: 'after', session },
        );
        if (!capacityAvailable) throw new AppError(409, 'EVENT_FULL', 'This event has reached capacity.');
        [registration] = await Registration.create([{
          eventId: event._id, userId: req.user._id, status: 'confirmed', quantity: 1,
          amountMinor: 0, currency: event.currency,
        }], { session });
        const token = createTicketToken();
        const [ticket] = await Ticket.create([{
          registrationId: registration._id, eventId: event._id, userId: req.user._id,
          tokenHash: hashTicketToken(token), encryptedToken: encryptTicketToken(token, config), issuedAt: now,
        }], { session });
        registration.ticketId = ticket._id;
        await registration.save({ session });
      });
    } finally {
      await session.endSession();
    }
    res.status(201).json({ data: { registration: {
      id: String(registration._id), eventId: String(registration.eventId), status: registration.status,
      quantity: registration.quantity, amountMinor: registration.amountMinor, currency: registration.currency,
      createdAt: registration.createdAt, ticketId: String(registration.ticketId),
    } }, error: null });
  });

  publicRouter.get('/', validate(eventListQuerySchema, 'query'), async (req, res) => {
    const { q, category, page, limit } = req.validatedQuery;
    const filter = { status: 'published', ...(category ? { category } : {}) };
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [{ title: { $regex: escaped, $options: 'i' } }, { description: { $regex: escaped, $options: 'i' } }, { venue: { $regex: escaped, $options: 'i' } }];
    }
    const [items, total] = await Promise.all([
      Event.find(filter).sort({ startsAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Event.countDocuments(filter),
    ]);
    res.json({ data: { items: items.map(eventView), page, limit, total, pages: Math.ceil(total / limit) }, error: null });
  });

  publicRouter.get('/:slug', validate(eventSlugParamsSchema, 'params'), async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' }).lean();
    if (!event) throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
    res.json({ data: { event: eventView(event) }, error: null });
  });

  adminRouter.use(...admin);
  adminRouter.get('/events', async (_req, res) => {
    const items = await Event.find({ status: { $ne: 'archived' } }).sort({ startsAt: 1 }).lean();
    res.json({ data: { items: items.map(eventView) }, error: null });
  });

  adminRouter.get('/dashboard', async (_req, res) => {
    const [eventCounts, registrationCounts, upcomingEvents] = await Promise.all([
      Event.aggregate([{ $match: { status: { $ne: 'archived' } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Registration.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Event.find({ status: 'published', startsAt: { $gte: new Date() } }).sort({ startsAt: 1 }).limit(5).lean(),
    ]);
    res.json({ data: {
      events: Object.fromEntries(eventCounts.map(({ _id, count }) => [_id, count])),
      registrations: Object.fromEntries(registrationCounts.map(({ _id, count }) => [_id, count])),
      upcomingEvents: upcomingEvents.map(eventView),
    }, error: null });
  });

  adminRouter.get('/registrations', validate(registrationListQuerySchema, 'query'), async (req, res) => {
    const { eventId, status, page, limit } = req.validatedQuery;
    const filter = { ...(eventId ? { eventId } : {}), ...(status ? { status } : {}) };
    const [items, total] = await Promise.all([
      Registration.find(filter).sort({ createdAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit)
        .populate({ path: 'userId', select: 'name email' }).populate({ path: 'eventId', select: 'title slug startsAt' }).populate({ path: 'ticketId', select: 'status checkedInAt' }).lean(),
      Registration.countDocuments(filter),
    ]);
    const safeItems = items.map((item) => ({
      id: String(item._id), status: item.status, quantity: item.quantity, amountMinor: item.amountMinor,
      currency: item.currency, createdAt: item.createdAt,
      ticket: item.ticketId ? { status: item.ticketId.status, checkedInAt: item.ticketId.checkedInAt } : null,
      attendee: item.userId ? { id: String(item.userId._id), name: item.userId.name, email: item.userId.email } : null,
      event: item.eventId ? { id: String(item.eventId._id), title: item.eventId.title, slug: item.eventId.slug, startsAt: item.eventId.startsAt } : null,
    }));
    res.json({ data: { items: safeItems, page, limit, total, pages: Math.ceil(total / limit) }, error: null });
  });

  adminRouter.post('/events', csrf, validate(eventCreateSchema), async (req, res) => {
    const body = req.body;
    validateEventDates(body);
    const event = await Event.create({ ...body, slug: body.slug || slugFromTitle(body.title), createdBy: req.user._id });
    res.status(201).json({ data: { event: eventView(event) }, error: null });
  });

  adminRouter.get('/events/:eventId', validate(eventParamsSchema, 'params'), async (req, res) => {
    const event = await Event.findById(req.params.eventId).lean();
    if (!event || event.status === 'archived') throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
    res.json({ data: { event: eventView(event) }, error: null });
  });

  adminRouter.patch('/events/:eventId', csrf, validate(eventParamsSchema, 'params'), validate(eventUpdateSchema), async (req, res) => {
    const event = await Event.findById(req.params.eventId);
    if (!event || event.status === 'archived') throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
    const body = req.body;
    if (body.capacity !== undefined && body.capacity < event.reservedCount + event.confirmedCount) {
      throw new AppError(409, 'CAPACITY_BELOW_REGISTRATIONS', 'Capacity cannot be lower than existing reservations and registrations.');
    }
    if (body.slug && body.slug !== event.slug) throw new AppError(400, 'SLUG_IMMUTABLE', 'Event slugs cannot be changed after creation.');
    Object.assign(event, body);
    validateEventDates(event);
    await event.save();
    res.json({ data: { event: eventView(event) }, error: null });
  });

  adminRouter.post('/events/:eventId/publish', csrf, validate(eventParamsSchema, 'params'), async (req, res) => {
    const event = await Event.findById(req.params.eventId);
    if (!event || event.status === 'archived') throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
    validateEventDates(event);
    event.status = 'published';
    await event.save();
    res.json({ data: { event: eventView(event) }, error: null });
  });

  adminRouter.post('/events/:eventId/archive', csrf, validate(eventParamsSchema, 'params'), async (req, res) => {
    const event = await Event.findById(req.params.eventId);
    if (!event || event.status === 'archived') throw new AppError(404, 'EVENT_NOT_FOUND', 'This event is not available.');
    event.status = 'archived';
    await event.save();
    res.json({ data: { event: eventView(event) }, error: null });
  });

  return { publicRouter, adminRouter };
}
