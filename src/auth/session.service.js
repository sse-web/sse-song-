import { randomUUID } from 'node:crypto';
import { redis } from '../config/redis-client.js';
import { env } from '../config/env.js';

const key = (id) => `sme:session:${id}`;
export const sessionCookieName = env.NODE_ENV === 'production' ? '__Host-sme_session' : 'sme_session';

export async function createSession(user) {
  const id = randomUUID();
  const session = {
    user: {
      id: String(user.sub),
      name: typeof user.name === 'string' ? user.name : null,
      email: typeof user.email === 'string' ? user.email : null,
      emailVerified: user.email_verified === true,
      roles: Array.isArray(user.roles) ? user.roles.filter((x) => typeof x === 'string').slice(0, 30) : []
    },
    createdAt: Date.now()
  };
  await redis.set(key(id), JSON.stringify(session), 'EX', env.AUTH_SESSION_TTL_SECONDS);
  return id;
}

export async function getSession(id) {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const raw = await redis.get(key(id));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { await redis.del(key(id)); return null; }
}

export async function deleteSession(id) {
  if (id && /^[0-9a-f-]{36}$/i.test(id)) await redis.del(key(id));
}

export function sessionCookieOptions() {
  return { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: env.AUTH_SESSION_TTL_SECONDS * 1000 };
}
