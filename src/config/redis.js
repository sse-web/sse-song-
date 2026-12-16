import { env } from './env.js';

export function redisConnectionOptions() {
  const url = new URL(env.REDIS_URL);
  const options = {
    host: url.hostname,
    port: Number(url.port || 6379),
    maxRetriesPerRequest: null,
    enableReadyCheck: true
  };
  if (url.username) options.username = decodeURIComponent(url.username);
  if (url.password) options.password = decodeURIComponent(url.password);
  if (url.protocol === 'rediss:') options.tls = {};
  const db = url.pathname.slice(1);
  if (db) options.db = Number(db);
  return options;
}
