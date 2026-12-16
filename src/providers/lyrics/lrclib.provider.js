import { LyricsProvider } from './lyrics-provider.interface.js';
import { ApiError } from '../../utils/api-error.js';

const DEFAULT_BASE_URL = 'https://lrclib.net';
const normalize = (value = '') => value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export class LrclibProvider extends LyricsProvider {
  constructor({ baseUrl = DEFAULT_BASE_URL, timeoutMs = 8000, fetchImpl = fetch } = {}) {
    super({ id: 'lrclib', name: 'LRCLIB' });
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
  }

  get capabilities() {
    return { plainLyrics: true, syncedLyrics: true, instrumental: true };
  }

  async search(track) {
    if (!track?.title || !Array.isArray(track.artists) || track.artists.length === 0) return null;

    const params = new URLSearchParams({
      track_name: track.title,
      artist_name: track.artists.map((artist) => artist.name).join(', ')
    });
    if (track.album?.name) params.set('album_name', track.album.name);
    if (Number.isFinite(track.durationMs)) params.set('duration', String(Math.round(track.durationMs / 1000)));

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/api/get?${params}`, {
        headers: { Accept: 'application/json', 'User-Agent': 'SSE-Music-Engine/1.0 (lyrics metadata lookup)' },
        signal: controller.signal
      });

      if (response.status === 404) return null;
      if (response.status === 429) {
        throw new ApiError(503, 'LYRICS_PROVIDER_RATE_LIMITED', 'The lyrics provider is rate limiting requests. Try again later.');
      }
      if (!response.ok) {
        throw new ApiError(502, 'LYRICS_PROVIDER_ERROR', 'The lyrics provider could not complete the request.');
      }

      const data = await response.json();
      if (!data || (!data.plainLyrics && !data.syncedLyrics && !data.instrumental)) return null;
      return this.#normalizeResult(data, track);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(502, 'LYRICS_PROVIDER_UNAVAILABLE', 'The lyrics provider is temporarily unavailable.');
    } finally {
      clearTimeout(timeout);
    }
  }

  #normalizeResult(data, requestedTrack) {
    const title = data.trackName ?? requestedTrack.title;
    const artist = data.artistName ?? requestedTrack.artists.map((item) => item.name).join(', ');
    return {
      provider: this.id,
      title,
      artist,
      album: data.albumName ?? null,
      durationSeconds: Number.isFinite(data.duration) ? data.duration : null,
      plainLyrics: data.plainLyrics ?? null,
      syncedLyrics: data.syncedLyrics ?? null,
      instrumental: Boolean(data.instrumental),
      sourceUrl: 'https://lrclib.net',
      match: {
        title: normalize(title) === normalize(requestedTrack.title),
        artist: normalize(artist) === normalize(requestedTrack.artists.map((item) => item.name).join(' '))
      }
    };
  }
}

export const lrclibProvider = new LrclibProvider();
