import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  MONGODB_URI: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().url(),
  UPLOAD_DIR: z.string().optional(),
  STORAGE_PROVIDER: z.enum(['local', 'cloudinary']).default('local'),
  CLOUDINARY_URL: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  TICKET_TOKEN_ENCRYPTION_KEY: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  SESSION_MAX_AGE_MS: z.coerce.number().int().positive().default(86400000),
});

export function loadConfig(env = process.env) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid server configuration: ${missing}`);
  }
  if (parsed.data.NODE_ENV === 'production') {
    const issues = [];
    if (new URL(parsed.data.APP_ORIGIN).protocol !== 'https:') issues.push('APP_ORIGIN must use HTTPS');
    if (!parsed.data.MONGODB_URI.startsWith('mongodb+srv://')) issues.push('MONGODB_URI must use a TLS-enabled Atlas mongodb+srv URI');
    if (parsed.data.STORAGE_PROVIDER !== 'cloudinary' || !parsed.data.CLOUDINARY_URL) issues.push('Cloudinary production image storage must be configured');
    if (Buffer.from(parsed.data.TICKET_TOKEN_ENCRYPTION_KEY || '', 'base64').length !== 32) issues.push('TICKET_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes');
    if (!parsed.data.RAZORPAY_KEY_ID?.startsWith('rzp_test_') || !parsed.data.RAZORPAY_KEY_SECRET || !parsed.data.RAZORPAY_WEBHOOK_SECRET) issues.push('Razorpay test credentials and webhook secret must be configured');
    if (issues.length) throw new Error(`Invalid production configuration: ${issues.join('; ')}.`);
  }
  return {
    ...parsed.data,
    UPLOAD_DIR: path.resolve(parsed.data.UPLOAD_DIR || './var/uploads'),
    COOKIE_SECURE: parsed.data.NODE_ENV === 'production',
    STORAGE_PROVIDER: parsed.data.STORAGE_PROVIDER,
    CLOUDINARY_URL: parsed.data.CLOUDINARY_URL,
    RAZORPAY_KEY_ID: parsed.data.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: parsed.data.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: parsed.data.RAZORPAY_WEBHOOK_SECRET,
    TICKET_TOKEN_ENCRYPTION_KEY: parsed.data.TICKET_TOKEN_ENCRYPTION_KEY,
  };
}


