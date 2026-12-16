import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env.js';

let metadataPromise;
let jwks;

export async function getOidcMetadata() {
  if (!metadataPromise) {
    metadataPromise = (async () => {
      const issuer = env.SSE_ACCOUNTS_ISSUER.replace(/\/$/, '');
      const response = await fetch(`${issuer}/.well-known/openid-configuration`, {
        headers: { accept: 'application/json' }, signal: AbortSignal.timeout(env.OAUTH_HTTP_TIMEOUT_MS)
      });
      if (!response.ok) throw new Error(`SSE Accounts discovery failed (${response.status}).`);
      const data = await response.json();
      if (String(data.issuer || '').replace(/\/$/, '') !== issuer || !data.authorization_endpoint || !data.token_endpoint || !data.userinfo_endpoint || !data.jwks_uri) {
        throw new Error('SSE Accounts returned incomplete or unexpected OpenID Connect metadata.');
      }
      return data;
    })().catch((error) => { metadataPromise = undefined; throw error; });
  }
  return metadataPromise;
}

export async function exchangeAuthorizationCode({ code, redirectUri, verifier }) {
  const metadata = await getOidcMetadata();
  const body = new URLSearchParams({
    grant_type: 'authorization_code', code, redirect_uri: redirectUri,
    code_verifier: verifier
  });
  if (!env.SSE_ACCOUNTS_CLIENT_SECRET) body.set('client_id', env.SSE_ACCOUNTS_CLIENT_ID);
  const headers = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
  if (env.SSE_ACCOUNTS_CLIENT_SECRET) {
    headers.authorization = `Basic ${Buffer.from(`${env.SSE_ACCOUNTS_CLIENT_ID}:${env.SSE_ACCOUNTS_CLIENT_SECRET}`).toString('base64')}`;
  }
  const response = await fetch(metadata.token_endpoint, {
    method: 'POST', headers, body, signal: AbortSignal.timeout(env.OAUTH_HTTP_TIMEOUT_MS)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`SSE Accounts token exchange failed (${response.status}): ${payload.error_description || payload.error || 'unknown error'}`);
  if (!payload.access_token || !payload.id_token) throw new Error('SSE Accounts did not return the required OIDC tokens.');
  if (!jwks) jwks = createRemoteJWKSet(new URL(metadata.jwks_uri));
  const verified = await jwtVerify(payload.id_token, jwks, {
    issuer: metadata.issuer, audience: env.SSE_ACCOUNTS_CLIENT_ID
  });
  return { tokens: payload, claims: verified.payload, metadata };
}

export async function getUserInfo(metadata, accessToken) {
  const response = await fetch(metadata.userinfo_endpoint, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
    signal: AbortSignal.timeout(env.OAUTH_HTTP_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`SSE Accounts userinfo request failed (${response.status}).`);
  return response.json();
}
