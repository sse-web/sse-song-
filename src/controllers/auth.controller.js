import { env } from '../config/env.js';
import { getOidcMetadata, exchangeAuthorizationCode, getUserInfo } from '../auth/oidc-client.js';
import { createSession, deleteSession, sessionCookieName, sessionCookieOptions } from '../auth/session.service.js';
import { randomToken, sha256, safeEqual } from '../auth/crypto.js';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { ApiError } from '../utils/api-error.js';

const pendingCookie = 'sme_oauth_pending';
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const transactionKey = createHash('sha256').update(env.AUTH_COOKIE_SECRET).digest();
function seal(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', transactionKey, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}
function unseal(value) {
  try {
    const data = Buffer.from(value, 'base64url');
    if (data.length < 29) return null;
    const decipher = createDecipheriv('aes-256-gcm', transactionKey, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
  } catch { return null; }
}
const parseCookie = (header, name) => {
  for (const part of String(header || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
};
export async function startLogin(req, res) {
  const metadata = await getOidcMetadata();
  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken(48);
  const challenge = sha256(verifier);
  const transaction = seal(b64({ state, nonce, verifier, createdAt: Date.now() }));
  res.cookie(pendingCookie, transaction, { ...sessionCookieOptions(), maxAge: 10 * 60 * 1000 });
  const url = new URL(metadata.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: 'code', client_id: env.SSE_ACCOUNTS_CLIENT_ID,
    redirect_uri: env.SSE_ACCOUNTS_REDIRECT_URI, scope: env.SSE_ACCOUNTS_SCOPES,
    state, nonce, code_challenge: challenge, code_challenge_method: 'S256'
  }).toString();
  res.redirect(302, url.toString());
}

export async function finishLogin(req, res) {
  const encoded = unseal(parseCookie(req.headers.cookie, pendingCookie));
  res.clearCookie(pendingCookie, { path: '/', secure: env.NODE_ENV === 'production', sameSite: 'lax' });
  if (!encoded) throw new ApiError(400, 'OAUTH_TRANSACTION_MISSING', 'The sign-in transaction expired. Please try again.');
  let transaction;
  try { transaction = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')); }
  catch { throw new ApiError(400, 'OAUTH_TRANSACTION_INVALID', 'The sign-in transaction is invalid.'); }
  if (!transaction.createdAt || Date.now() - transaction.createdAt > 10 * 60 * 1000 || !safeEqual(transaction.state, String(req.query.state || ''))) {
    throw new ApiError(400, 'OAUTH_STATE_INVALID', 'OAuth state validation failed. Please try signing in again.');
  }
  if (req.query.error) throw new ApiError(401, 'OAUTH_AUTHORIZATION_DENIED', 'SSE Accounts did not authorize this sign-in.');
  const code = String(req.query.code || '');
  if (!code || code.length > 4096) throw new ApiError(400, 'OAUTH_CODE_MISSING', 'The authorization code is missing.');
  const { tokens, claims, metadata } = await exchangeAuthorizationCode({ code, redirectUri: env.SSE_ACCOUNTS_REDIRECT_URI, verifier: transaction.verifier });
  if (!safeEqual(claims.nonce || '', transaction.nonce)) throw new ApiError(401, 'OAUTH_NONCE_INVALID', 'The identity token nonce did not match.');
  const userInfo = await getUserInfo(metadata, tokens.access_token);
  if (!userInfo.sub || !safeEqual(userInfo.sub, claims.sub)) throw new ApiError(401, 'OAUTH_SUBJECT_MISMATCH', 'The identity returned by SSE Accounts could not be verified.');
  const sessionId = await createSession(userInfo);
  res.cookie(sessionCookieName, sessionId, sessionCookieOptions());
  res.redirect(302, env.AUTH_SUCCESS_REDIRECT_URL);
}

export async function logout(req, res) {
  await deleteSession(req.auth?.sessionId);
  res.clearCookie(sessionCookieName, { path: '/', secure: env.NODE_ENV === 'production', sameSite: 'lax' });
  res.status(200).json({ success: true, message: 'Signed out.' });
}

export function currentUser(req, res) {
  res.status(200).json({ success: true, data: { user: req.auth.user } });
}
