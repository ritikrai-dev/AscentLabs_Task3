import { timingSafeEqual } from 'node:crypto';
import { AppError } from '../lib/AppError.js';

export function requireAuth(User) {
  return async (req, _res, next) => {
    try {
      if (!req.session?.userId) throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      const user = await User.findOne({ _id: req.session.userId, status: 'active' }).select('_id name email role status');
      if (!user) throw new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      req.user = user;
      next();
    } catch (error) { next(error); }
  };
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError(401, 'AUTH_REQUIRED', 'Sign in to continue.'));
    if (req.user.role !== role) return next(new AppError(403, 'FORBIDDEN', 'You do not have access to this resource.'));
    return next();
  };
}

export function requireCsrf(config) {
  return (req, _res, next) => {
    const origin = req.get('origin');
    if (origin && !isAllowedRequestOrigin(origin, config)) return next(new AppError(403, 'BAD_ORIGIN', 'Request origin is not allowed.'));
    const submitted = req.get('x-csrf-token');
    const expected = req.session?.csrfToken;
    if (!submitted || !expected || !constantTimeTokenMatch(submitted, expected)) {
      return next(new AppError(403, 'CSRF_INVALID', 'Refresh the page and try again.'));
    }
    return next();
  };
}

export function isAllowedRequestOrigin(origin, config) {
  if (!origin) return true;
  try {
    const requestUrl = new URL(origin);
    const configuredUrl = new URL(config.APP_ORIGIN);
    if (requestUrl.origin === configuredUrl.origin) return true;
    if (config.NODE_ENV !== 'development') return false;
    const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
    const vitePorts = new Set(['5173', '5174']);
    return loopbackHosts.has(requestUrl.hostname)
      && loopbackHosts.has(configuredUrl.hostname)
      && requestUrl.protocol === configuredUrl.protocol
      && (requestUrl.port === configuredUrl.port || (vitePorts.has(requestUrl.port) && vitePorts.has(configuredUrl.port)))
      && requestUrl.origin === origin;
  } catch {
    return false;
  }
}

function constantTimeTokenMatch(left, right) {
  const submitted = Buffer.from(left);
  const expected = Buffer.from(right);
  return submitted.length === expected.length && timingSafeEqual(submitted, expected);
}
