import { spotifyArtworkProvider } from '../providers/artwork/spotify-artwork.provider.js';

export class ArtworkService {
  constructor({ provider = spotifyArtworkProvider } = {}) {
    this.provider = provider;
  }

  getArtwork(track) {
    return this.provider.getArtwork(track);
  }
}

export const artworkService = new ArtworkService();
