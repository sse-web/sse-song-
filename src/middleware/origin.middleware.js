import { env } from '../config/env.js';
import { ApiError } from '../utils/api-error.js';

export function requireTrustedOrigin(req, _res, next) {
  const origin = req.get('origin');
  // Non-browser clients generally omit Origin. Browser requests must match the allowlist.
  if (origin && !env.CORS_ORIGINS.includes('*') && !env.CORS_ORIGINS.includes(origin)) {
    return next(new ApiError(403, 'UNTRUSTED_ORIGIN', 'This request origin is not allowed.'));
  }
  next();
}
