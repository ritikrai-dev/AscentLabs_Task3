import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/AppError.js';
import { requireAuth, requireCsrf } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validation/schemas.js';

const hashOptions = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false });
const asyncSession = (operation) => new Promise((resolve, reject) => operation((error) => error ? reject(error) : resolve()));

function publicUser(user) {
  return { id: String(user._id), name: user.name, email: user.email, role: user.role };
}

async function startUserSession(req, user) {
  await asyncSession((done) => req.session.regenerate(done));
  req.session.userId = String(user._id);
  await asyncSession((done) => req.session.save(done));
}

export function createAuthRouter({ User, config }) {
  const router = Router();
  const csrf = requireCsrf(config);
  const auth = requireAuth(User);

  router.get('/csrf', (req, res) => {
    req.session.csrfToken ||= randomBytes(32).toString('base64url');
    res.json({ data: { csrfToken: req.session.csrfToken }, error: null });
  });

  router.post('/register', authLimiter, csrf, validate(registerSchema), async (req, res) => {
    const passwordHash = await argon2.hash(req.body.password, hashOptions);
    const user = await User.create({ name: req.body.name, email: req.body.email, passwordHash, role: 'student' });
    await startUserSession(req, user);
    res.status(201).json({ data: { user: publicUser(user) }, error: null });
  });

  router.post('/login', authLimiter, csrf, validate(loginSchema), async (req, res) => {
    const user = await User.findOne({ email: req.body.email, status: 'active' }).select('+passwordHash');
    if (!user || !(await argon2.verify(user.passwordHash, req.body.password))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    user.lastLoginAt = new Date();
    await user.save();
    await startUserSession(req, user);
    res.json({ data: { user: publicUser(user) }, error: null });
  });

  router.post('/logout', auth, csrf, async (req, res, next) => {
    try {
      await asyncSession((done) => req.session.destroy(done));
      res.clearCookie('passentry.sid', { httpOnly: true, sameSite: 'strict', secure: config.COOKIE_SECURE, path: '/' });
      res.json({ data: { loggedOut: true }, error: null });
    } catch (error) { next(error); }
  });

  router.get('/me', auth, (req, res) => res.json({ data: { user: publicUser(req.user) }, error: null }));
  return router;
}
