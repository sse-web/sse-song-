import { ApiError } from './api-error.js';

const SUPPORTED_TYPES = new Set(['track', 'album', 'playlist']);
const ID_PATTERN = /^[A-Za-z0-9]{22}$/;

export function parseSpotifyUrl(input) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new ApiError(400, 'INVALID_SPOTIFY_URL', 'A Spotify URL is required.');
  }

  let url;
  try {
    url = new URL(input.trim());
  } catch {
    throw new ApiError(400, 'INVALID_SPOTIFY_URL', 'The supplied URL is not valid.');
  }

  const hostname = url.hostname.toLowerCase();
  if (!['open.spotify.com', 'spotify.link'].includes(hostname)) {
    throw new ApiError(400, 'UNSUPPORTED_URL', 'Only open.spotify.com Spotify links are supported in this release.');
  }
  if (hostname === 'spotify.link') {
    throw new ApiError(400, 'SHORT_URL_UNSUPPORTED', 'Spotify short links are not supported yet. Provide the full open.spotify.com URL.');
  }

  const parts = url.pathname.split('/').filter(Boolean);
  const type = parts[0];
  const id = parts[1];
  if (!SUPPORTED_TYPES.has(type) || !id || !ID_PATTERN.test(id)) {
    throw new ApiError(400, 'UNSUPPORTED_SPOTIFY_RESOURCE', 'Supported URLs are Spotify track, album and playlist links.');
  }

  return { type, id, url: `https://open.spotify.com/${type}/${id}` };
}
