import { env } from '../../config/env.js';
import { ApiError } from '../../utils/api-error.js';
import { logger } from '../../utils/logger.js';

export class SpotifyClient {
  #accessToken;
  #expiresAt = 0;
  #tokenPromise;

  assertConfigured() {
    if (!env.spotifyConfigured) {
      throw new ApiError(503, 'SPOTIFY_NOT_CONFIGURED', 'Spotify API credentials are not configured on this server.');
    }
  }

  async #getToken() {
    this.assertConfigured();
    if (this.#accessToken && Date.now() < this.#expiresAt - 60_000) return this.#accessToken;
    if (this.#tokenPromise) return this.#tokenPromise;

    this.#tokenPromise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), env.SPOTIFY_TIMEOUT_MS);
      try {
        const credentials = Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString('base64');
        const response = await fetch(`${env.SPOTIFY_ACCOUNTS_BASE_URL}/api/token`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: new URLSearchParams({ grant_type: 'client_credentials' }),
          signal: controller.signal
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          logger.error({ status: response.status }, 'Spotify token request failed');
          throw new ApiError(502, 'SPOTIFY_AUTH_FAILED', 'Could not authenticate with Spotify. Check the server credentials.');
        }
        this.#accessToken = data.access_token;
        this.#expiresAt = Date.now() + (data.expires_in * 1000);
        return this.#accessToken;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(502, 'SPOTIFY_AUTH_UNAVAILABLE', 'Spotify authentication is temporarily unavailable.');
      } finally {
        clearTimeout(timeout);
        this.#tokenPromise = undefined;
      }
    })();
    return this.#tokenPromise;
  }

  async request(path, { query = {} } = {}) {
    const token = await this.#getToken();
    const url = new URL(`${env.SPOTIFY_API_BASE_URL}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.SPOTIFY_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 404) throw new ApiError(404, 'SPOTIFY_RESOURCE_NOT_FOUND', 'The Spotify resource was not found or is not accessible.');
      if (response.status === 401) {
        this.#accessToken = undefined;
        this.#expiresAt = 0;
        throw new ApiError(502, 'SPOTIFY_TOKEN_REJECTED', 'Spotify rejected the server access token. Please retry.');
      }
      if (response.status === 429) {
        const retryAfter = Number(response.headers.get('retry-after') || 1);
        throw new ApiError(503, 'SPOTIFY_RATE_LIMITED', 'Spotify is rate limiting requests. Please retry later.', { retryAfterSeconds: retryAfter });
      }
      if (!response.ok) {
        logger.warn({ status: response.status, path }, 'Spotify API request failed');
        throw new ApiError(502, 'SPOTIFY_API_ERROR', 'Spotify could not complete the metadata request.');
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(502, 'SPOTIFY_API_UNAVAILABLE', 'Spotify API is temporarily unavailable.');
    } finally {
      clearTimeout(timeout);
    }
  }
}

export const spotifyClient = new SpotifyClient();
