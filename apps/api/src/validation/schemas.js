import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Must be a valid identifier.');
const isoDate = z.string().datetime({ offset: true }).transform((value) => new Date(value));

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
}).strict();

export const loginSchema = z.object({
  email: z.email().trim().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
}).strict();

const eventFields = {
  title: z.string().trim().min(3).max(120),
  slug: z.string().trim().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  category: z.enum(['Culture', 'Tech', 'Community', 'Sports', 'Academic']),
  description: z.string().trim().min(10).max(5000),
  venue: z.string().trim().min(2).max(200),
  startsAt: isoDate,
  endsAt: isoDate,
  timezone: z.string().trim().min(1).max(80).refine((value) => {
    try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; }
    catch { return false; }
  }, 'Must be a valid IANA timezone.'),
  registrationOpensAt: isoDate.nullable().optional(),
  registrationClosesAt: isoDate.nullable().optional(),
  capacity: z.number().int().min(1).max(100000),
  priceMinor: z.number().int().min(0).max(100000000),
  currency: z.string().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()),
};

const eventImageSchema = z.object({
  storageKey: z.string().min(1).max(100),
  publicUrl: z.string().refine((value) => value.startsWith('/media/') || value.startsWith('https://')).max(300),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).nullable();

export const eventCreateSchema = z.object({ ...eventFields, image: eventImageSchema.optional() }).strict().superRefine((value, ctx) => {
  if (value.endsAt <= value.startsAt) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'End time must be after start time.' });
  if (value.registrationOpensAt && value.registrationClosesAt && value.registrationClosesAt <= value.registrationOpensAt) {
    ctx.addIssue({ code: 'custom', path: ['registrationClosesAt'], message: 'Registration close must be after it opens.' });
  }
});

export const eventUpdateSchema = z.object(eventFields).partial().extend({
  image: eventImageSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required.');

export const eventParamsSchema = z.object({ eventId: objectId });
export const eventSlugParamsSchema = z.object({ slug: z.string().min(1).max(100) });
export const eventListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(['Culture', 'Tech', 'Community', 'Sports', 'Academic']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
}).strict();

export const registrationListQuerySchema = z.object({
  eventId: objectId.optional(),
  status: z.enum(['pending_payment', 'confirmed', 'cancelled', 'expired', 'refunded']).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict();
