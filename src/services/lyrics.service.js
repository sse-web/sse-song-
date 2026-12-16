import { lrclibProvider } from '../providers/lyrics/lrclib.provider.js';

export class LyricsService {
  constructor({ providers = [lrclibProvider] } = {}) {
    this.providers = providers;
  }

  async findLyrics(track) {
    for (const provider of this.providers) {
      const result = await provider.search(track);
      if (result) return { available: true, ...result };
    }
    return { available: false, provider: null, plainLyrics: null, syncedLyrics: null, instrumental: false };
  }
}

export const lyricsService = new LyricsService();
