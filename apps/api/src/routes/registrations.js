import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

export function createRegistrationRouter({ User, Registration }) {
  const router = Router();
  router.use(requireAuth(User));

  router.get('/me', async (req, res) => {
    const items = await Registration.find({ userId: req.user._id })
      .sort({ createdAt: -1, _id: 1 })
      .populate({ path: 'eventId', select: 'title slug category venue startsAt endsAt timezone image status' })
      .lean();
    res.json({ data: { items: items.map((item) => ({
      id: String(item._id), status: item.status, quantity: item.quantity, amountMinor: item.amountMinor,
      currency: item.currency, createdAt: item.createdAt,
      event: item.eventId ? {
        id: String(item.eventId._id), title: item.eventId.title, slug: item.eventId.slug,
        category: item.eventId.category, venue: item.eventId.venue, startsAt: item.eventId.startsAt,
        endsAt: item.eventId.endsAt, timezone: item.eventId.timezone, image: item.eventId.image,
      } : null,
    })) }, error: null });
  });

  return router;
}
