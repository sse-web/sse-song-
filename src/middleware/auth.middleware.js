import { getSession, sessionCookieName } from '../auth/session.service.js';
import { ApiError } from '../utils/api-error.js';

function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim());
  }
  return null;
}

export async function attachUser(req, _res, next) {
  try {
    const id = readCookie(req.headers.cookie, sessionCookieName);
    const session = await getSession(id);
    if (session?.user?.id) req.auth = { sessionId: id, user: session.user };
    next();
  } catch (error) { next(error); }
}

export function requireAuth(req, _res, next) {
  if (!req.auth?.user?.id) return next(new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in with SSE Accounts to use this endpoint.'));
  next();
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    const roles = req.auth?.user?.roles ?? [];
    if (!allowedRoles.some((role) => roles.includes(role))) {
      return next(new ApiError(403, 'INSUFFICIENT_ROLE', 'Your SSE Accounts identity does not have permission to access this resource.'));
    }
    next();
  };
}
