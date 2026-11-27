import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { requireAuth, requireCsrf, requireRole } from '../middleware/auth.js';
import { AppError } from '../lib/AppError.js';
import { eventSlugParamsSchema } from '../validation/schemas.js';
import { validate } from '../middleware/validate.js';
import { createTicketToken, encryptTicketToken, hashTicketToken } from '../services/ticketTokens.js';

const equalSignature = (expected, actual) => {
  const left = Buffer.from(expected, 'hex'); const right = Buffer.from(actual || '', 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
};
async function razorpayRequest(config, path, body) {
  if (!config.RAZORPAY_KEY_ID?.startsWith('rzp_test_') || !config.RAZORPAY_KEY_SECRET) throw new AppError(503, 'PAYMENTS_UNAVAILABLE', 'Test payments are not configured.');
  const response = await fetch(`https://api.razorpay.com/v1${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Basic ${Buffer.from(`${config.RAZORPAY_KEY_ID}:${config.RAZORPAY_KEY_SECRET}`).toString('base64')}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json();
  if (!response.ok) throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Payment provider could not complete the request.');
  return data;
}

export function createPaymentRouter({ User, Event, Registration, Payment, Ticket, config }) {
  const router = Router(); const webhookRouter = Router(); router.use(requireAuth(User));
  router.post('/events/:slug/register', requireRole('student'), requireCsrf(config), validate(eventSlugParamsSchema, 'params'), async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: 'published' }).lean();
    if (!event || event.priceMinor < 1) throw new AppError(404, 'PAID_EVENT_NOT_FOUND', 'Paid event not found.');
    const now = new Date();
    if (event.startsAt <= now || (event.registrationOpensAt && event.registrationOpensAt > now) || (event.registrationClosesAt && event.registrationClosesAt <= now)) throw new AppError(409, 'REGISTRATION_CLOSED', 'Registration is not open for this event.');
    const existing = await Registration.findOne({ eventId: event._id, userId: req.user._id }).populate('paymentId');
    if (existing) {
      if (existing.status === 'pending_payment' && existing.reservationExpiresAt > now && existing.paymentId && ['created', 'failed'].includes(existing.paymentId.status)) {
        return res.status(200).json({ data: { registration: { id: String(existing._id), status: existing.status, expiresAt: existing.reservationExpiresAt }, checkout: { keyId: config.RAZORPAY_KEY_ID, orderId: existing.paymentId.providerOrderId, amount: existing.paymentId.amountMinor, currency: existing.paymentId.currency, name: 'PassEntry', description: event.title }, idempotent: true }, error: null });
      }
      if (existing.status === 'confirmed') throw new AppError(409, 'ALREADY_REGISTERED', 'You are already registered for this event.');
      throw new AppError(409, 'REGISTRATION_IN_PROGRESS', 'This registration is already being processed. Check its payment status and try again.');
    }
    const expires = new Date(now.getTime() + 15 * 60 * 1000);
    const session = await Event.startSession(); let registration; let order;
    try {
      await session.withTransaction(async () => {
        const capacity = await Event.findOneAndUpdate({ _id: event._id, status: 'published', $expr: { $lt: [{ $add: ['$reservedCount', '$confirmedCount'] }, '$capacity'] } }, { $inc: { reservedCount: 1 } }, { returnDocument: 'after', session });
        if (!capacity) throw new AppError(409, 'EVENT_FULL', 'This event has reached capacity.');
        [registration] = await Registration.create([{ eventId: event._id, userId: req.user._id, status: 'pending_payment', quantity: 1, amountMinor: event.priceMinor, currency: event.currency, reservationExpiresAt: expires }], { session });
      });
    } finally { await session.endSession(); }
    try {
      order = await razorpayRequest(config, '/orders', { amount: event.priceMinor, currency: event.currency, receipt: String(registration._id), notes: { registrationId: String(registration._id), eventId: String(event._id) } });
      if (typeof order.id !== 'string' || order.amount !== event.priceMinor || order.currency !== event.currency) throw new AppError(502, 'PAYMENT_ORDER_MISMATCH', 'Payment provider returned an order that does not match this registration.');
      const payment = await Payment.create({ registrationId: registration._id, provider: 'razorpay', providerOrderId: order.id, amountMinor: event.priceMinor, currency: event.currency });
      registration.paymentId = payment._id; await registration.save();
    } catch (error) {
      if (error?.code === 11000) {
        const prior = await Registration.findOne({ eventId: event._id, userId: req.user._id }).populate('paymentId');
        if (prior?.status === 'pending_payment' && prior.paymentId) return res.status(200).json({ data: { registration: { id: String(prior._id), status: prior.status, expiresAt: prior.reservationExpiresAt }, checkout: { keyId: config.RAZORPAY_KEY_ID, orderId: prior.paymentId.providerOrderId, amount: prior.paymentId.amountMinor, currency: prior.paymentId.currency, name: 'PassEntry', description: event.title }, idempotent: true }, error: null });
        throw new AppError(409, 'REGISTRATION_IN_PROGRESS', 'This registration is already being processed. Retry shortly.');
      }
      await Registration.updateOne({ _id: registration._id, status: 'pending_payment' }, { $set: { status: 'expired' } });
      await Event.updateOne({ _id: event._id, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1 } });
      throw error;
    }
    res.status(201).json({ data: { registration: { id: String(registration._id), status: registration.status, expiresAt: expires }, checkout: { keyId: config.RAZORPAY_KEY_ID, orderId: order.id, amount: order.amount, currency: order.currency, name: 'PassEntry', description: event.title } }, error: null });
  });

  router.post('/registrations/:registrationId/cancel', requireRole('student'), requireCsrf(config), async (req, res) => {
    const registration = await Registration.findOne({ _id: req.params.registrationId, userId: req.user._id }).populate('paymentId');
    if (!registration) throw new AppError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
    if (registration.status === 'cancelled') return res.json({ data: { status: 'cancelled', idempotent: true }, error: null });
    if (registration.status !== 'pending_payment' || !registration.paymentId) throw new AppError(409, 'CANCELLATION_UNAVAILABLE', 'This registration can no longer be cancelled.');
    const providerPayments = await razorpayRequest(config, `/orders/${encodeURIComponent(registration.paymentId.providerOrderId)}/payments`);
    const unresolved = (providerPayments.items || []).some((payment) => !['failed'].includes(payment.status));
    if (unresolved) throw new AppError(409, 'PAYMENT_PENDING', 'The payment provider still has an active or successful payment for this order.');
    const session = await Registration.startSession();
    try { await session.withTransaction(async () => {
      const current = await Registration.findOne({ _id: registration._id, userId: req.user._id }).session(session);
      if (current.status === 'cancelled') return;
      if (current.status !== 'pending_payment') throw new AppError(409, 'CANCELLATION_UNAVAILABLE', 'This registration can no longer be cancelled.');
      const payment = await Payment.findById(current.paymentId).session(session);
      if (payment.status === 'captured') throw new AppError(409, 'PAYMENT_ALREADY_CAPTURED', 'A captured payment cannot be cancelled here.');
      current.status = 'cancelled'; current.reservationExpiresAt = null; await current.save({ session });
      payment.status = 'cancelled'; await payment.save({ session });
      await Event.updateOne({ _id: current.eventId, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1 } }, { session });
    }); } finally { await session.endSession(); }
    res.json({ data: { status: 'cancelled', idempotent: false }, error: null });
  });

  router.post('/razorpay/verify', requireRole('student'), requireCsrf(config), async (req, res) => {
    const { registrationId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
    if (![registrationId, orderId, paymentId, signature].every((part) => typeof part === 'string' && part.length < 200)) throw new AppError(400, 'INVALID_PAYMENT_RESPONSE', 'Payment response is incomplete.');
    const payment = await Payment.findOne({ provider: 'razorpay', providerOrderId: orderId }).populate('registrationId');
    if (!payment || String(payment.registrationId.userId) !== String(req.user._id) || String(payment.registrationId._id) !== registrationId) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    const expected = createHmac('sha256', config.RAZORPAY_KEY_SECRET || '').update(`${orderId}|${paymentId}`).digest('hex');
    if (!equalSignature(expected, signature)) throw new AppError(400, 'PAYMENT_SIGNATURE_INVALID', 'Payment signature could not be verified.');
    const providerPayment = await razorpayRequest(config, `/payments/${encodeURIComponent(paymentId)}`);
    if (providerPayment.id !== paymentId || providerPayment.order_id !== orderId || providerPayment.amount !== payment.amountMinor || providerPayment.currency !== payment.currency || providerPayment.status !== 'captured') throw new AppError(409, 'PAYMENT_NOT_CAPTURED', 'The provider has not confirmed a captured payment.');
    const session = await Payment.startSession(); let ticket;
    try { await session.withTransaction(async () => {
      const current = await Payment.findById(payment._id).session(session);
      const reg = await Registration.findById(registrationId).session(session);
      if (reg.status === 'confirmed') { ticket = await Ticket.findOne({ registrationId }).session(session); return; }
      if (reg.status !== 'pending_payment' || !reg.reservationExpiresAt || reg.reservationExpiresAt <= new Date()) throw new AppError(409, 'REGISTRATION_EXPIRED', 'This registration reservation is no longer active.');
      const event = await Event.findById(reg.eventId).session(session);
      const token = createTicketToken();
      [ticket] = await Ticket.create([{ registrationId, eventId: reg.eventId, userId: req.user._id, tokenHash: hashTicketToken(token), encryptedToken: encryptTicketToken(token, config), issuedAt: new Date() }], { session });
      current.status = 'captured'; current.providerPaymentId = paymentId; current.signatureVerifiedAt = new Date(); await current.save({ session });
      reg.status = 'confirmed'; reg.ticketId = ticket._id; reg.reservationExpiresAt = null; await reg.save({ session });
      await Event.updateOne({ _id: event._id }, { $inc: { reservedCount: -1, confirmedCount: 1 } }, { session });
    }); } finally { await session.endSession(); }
    res.json({ data: { status: 'confirmed', ticketId: String(ticket?._id || '') }, error: null });
  });

  router.post('/razorpay/failure', requireRole('student'), requireCsrf(config), async (req, res) => {
    const { orderId, paymentId } = req.body || {};
    if (![orderId, paymentId].every((part) => typeof part === 'string' && part.length < 200)) throw new AppError(400, 'INVALID_PAYMENT_RESPONSE', 'Payment failure details are incomplete.');
    const payment = await Payment.findOne({ provider: 'razorpay', providerOrderId: orderId }).populate('registrationId');
    if (!payment || String(payment.registrationId.userId) !== String(req.user._id)) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    const providerPayment = await razorpayRequest(config, `/payments/${encodeURIComponent(paymentId)}`);
    if (providerPayment.order_id !== orderId || providerPayment.status !== 'failed' || providerPayment.amount !== payment.amountMinor || providerPayment.currency !== payment.currency) throw new AppError(409, 'PAYMENT_FAILURE_UNVERIFIED', 'The provider has not confirmed this payment failure.');
    const session = await Payment.startSession();
    try { await session.withTransaction(async () => {
      const current = await Payment.findById(payment._id).session(session);
      if (current.status === 'captured') return;
      current.providerPaymentId = paymentId; current.status = 'failed'; current.failureCode = providerPayment.error_code || 'PAYMENT_FAILED'; await current.save({ session });
    }); } finally { await session.endSession(); }
    res.json({ data: { status: 'failed' }, error: null });
  });
  router.get('/registrations/:registrationId', requireRole('student'), async (req, res) => {
    const registration = await Registration.findOne({ _id: req.params.registrationId, userId: req.user._id }).populate('paymentId', 'status providerOrderId').populate('eventId', 'slug title').lean();
    if (!registration) throw new AppError(404, 'REGISTRATION_NOT_FOUND', 'Registration not found.');
    res.json({ data: { registration: { id: String(registration._id), status: registration.status, amountMinor: registration.amountMinor, currency: registration.currency, ticketId: registration.ticketId ? String(registration.ticketId) : null, paymentStatus: registration.paymentId?.status || null, eventSlug: registration.eventId?.slug || null } }, error: null });
  });

  webhookRouter.post('/', async (req, res) => {
    if (!config.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(req.body)) throw new AppError(503, 'WEBHOOK_UNAVAILABLE', 'Payment webhook is not configured.');
    const signature = req.get('x-razorpay-signature') || '';
    const expected = createHmac('sha256', config.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex');
    if (!equalSignature(expected, signature)) throw new AppError(400, 'WEBHOOK_SIGNATURE_INVALID', 'Webhook signature is invalid.');
    const payload = JSON.parse(req.body.toString('utf8')); const eventId = req.get('x-razorpay-event-id');
    if (!eventId) throw new AppError(400, 'WEBHOOK_EVENT_ID_REQUIRED', 'Webhook event ID is required for duplicate protection.');
    if (!['payment.failed', 'payment.captured'].includes(payload.event)) return res.status(200).json({ received: true });
    const entity = payload.payload?.payment?.entity;
    if (entity?.order_id) {
      const session = await Payment.startSession();
      try { await session.withTransaction(async () => {
        const payment = await Payment.findOne({ provider: 'razorpay', providerOrderId: entity.order_id, webhookEventIds: { $ne: eventId } }).session(session);
        if (!payment) return;
        payment.webhookEventIds.push(eventId);
        const registration = await Registration.findById(payment.registrationId).session(session);
        if (payload.event === 'payment.failed') {
          if (entity.status !== 'failed') throw new AppError(400, 'WEBHOOK_STATUS_MISMATCH', 'Failed payment event has a non-failed status.');
          if (payment.status !== 'captured') { payment.status = 'failed'; payment.failureCode = entity.error_code || 'FAILED'; }
        } else if (payload.event === 'payment.captured') {
          if (entity.status !== 'captured' || entity.captured === false) throw new AppError(400, 'WEBHOOK_STATUS_MISMATCH', 'Captured payment event has a non-captured status.');
          if (entity.amount !== payment.amountMinor || entity.currency !== payment.currency) throw new AppError(400, 'WEBHOOK_AMOUNT_MISMATCH', 'Captured payment amount did not match the order.');
          payment.providerPaymentId = entity.id; payment.status = 'captured'; payment.signatureVerifiedAt = new Date();
          if (registration?.status === 'pending_payment' && registration.reservationExpiresAt > new Date()) {
            const token = createTicketToken();
            const [ticket] = await Ticket.create([{ registrationId: registration._id, eventId: registration.eventId, userId: registration.userId, tokenHash: hashTicketToken(token), encryptedToken: encryptTicketToken(token, config), issuedAt: new Date() }], { session });
            registration.status = 'confirmed'; registration.ticketId = ticket._id; registration.reservationExpiresAt = null; await registration.save({ session });
            await Event.updateOne({ _id: registration.eventId, reservedCount: { $gt: 0 } }, { $inc: { reservedCount: -1, confirmedCount: 1 } }, { session });
          }
        }
        await payment.save({ session });
      }); } finally { await session.endSession(); }
    }
    res.status(200).json({ received: true });
  });
  return { router, webhookRouter };
}
