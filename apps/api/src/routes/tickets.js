import { Router } from 'express';
import QRCode from 'qrcode';
import { requireAuth, requireCsrf, requireRole } from '../middleware/auth.js';
import { AppError } from '../lib/AppError.js';
import { decryptTicketToken } from '../services/ticketTokens.js';
import { eventParamsSchema } from '../validation/schemas.js';
import { validate } from '../middleware/validate.js';

export function createTicketRouter({ User, Ticket, Event, config }) {
  const router = Router();
  router.use(requireAuth(User));
  router.get('/me', async (req, res) => {
    const tickets = await Ticket.find({ userId: req.user._id, status: { $ne: 'revoked' } }).select('+encryptedToken').populate({ path: 'eventId', select: 'title slug venue startsAt endsAt timezone image' }).sort({ issuedAt: -1 }).lean();
    const items = await Promise.all(tickets.map(async (ticket) => {
      const manualCode = decryptTicketToken(ticket.encryptedToken, config);
      return {
      id: String(ticket._id), status: ticket.status, issuedAt: ticket.issuedAt,
      event: ticket.eventId && { id: String(ticket.eventId._id), title: ticket.eventId.title, slug: ticket.eventId.slug, venue: ticket.eventId.venue, startsAt: ticket.eventId.startsAt, endsAt: ticket.eventId.endsAt, timezone: ticket.eventId.timezone, image: ticket.eventId.image },
      manualCode,
      qrCode: await QRCode.toDataURL(manualCode, { errorCorrectionLevel: 'H', margin: 2, width: 256 }),
    }; }));
    res.json({ data: { items }, error: null });
  });
  router.get('/:ticketId', async (req, res) => {
    const ticket = await Ticket.findOne({ _id: req.params.ticketId, userId: req.user._id, status: { $ne: 'revoked' } }).select('+encryptedToken').populate({ path: 'eventId', select: 'title slug venue startsAt endsAt timezone image' }).lean();
    if (!ticket) throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found.');
    const manualCode = decryptTicketToken(ticket.encryptedToken, config);
    res.json({ data: { ticket: { id: String(ticket._id), status: ticket.status, issuedAt: ticket.issuedAt, checkedInAt: ticket.checkedInAt, event: ticket.eventId, manualCode, qrCode: await QRCode.toDataURL(manualCode, { errorCorrectionLevel: 'H', margin: 2, width: 320 }) } }, error: null });
  });
  router.post('/verify', requireRole('admin'), requireCsrf(config), async (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : '';
    const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId : '';
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token) || !/^[a-f\d]{24}$/i.test(eventId)) throw new AppError(400, 'INVALID_SCAN', 'Enter a valid ticket QR and event.');
    const { hashTicketToken } = await import('../services/ticketTokens.js');
    const tokenHash = hashTicketToken(token);
    const checkedIn = await Ticket.findOneAndUpdate({ tokenHash, eventId, status: 'valid' }, { $set: { status: 'checked_in', checkedInAt: new Date(), checkedInBy: req.user._id } }, { returnDocument: 'after' }).populate({ path: 'eventId', select: 'title' }).lean();
    if (checkedIn) return res.json({ data: { result: 'checked_in', ticketId: String(checkedIn._id), event: checkedIn.eventId?.title }, error: null });
    const ticket = await Ticket.findOne({ tokenHash }).select('eventId status').lean();
    if (!ticket) throw new AppError(404, 'INVALID_TICKET', 'This ticket is not valid.');
    if (String(ticket.eventId) !== eventId) throw new AppError(409, 'WRONG_EVENT', 'This ticket belongs to a different event.');
    if (ticket.status === 'checked_in') throw new AppError(409, 'ALREADY_CHECKED_IN', 'This ticket has already been checked in.');
    throw new AppError(409, 'TICKET_REVOKED', 'This ticket is no longer valid.');
  });
  return router;
}
