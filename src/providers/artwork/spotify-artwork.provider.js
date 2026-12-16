import { ArtworkProvider } from './artwork-provider.interface.js';

export class SpotifyArtworkProvider extends ArtworkProvider {
  constructor() {
    super({ id: 'spotify-artwork', name: 'Spotify artwork metadata' });
  }

  async getArtwork(track) {
    const album = track?.album;
    if (!album) return { provider: this.id, available: false, images: [] };

    const images = Array.isArray(album.artworkImages) && album.artworkImages.length
      ? album.artworkImages
      : Array.isArray(album.images) && album.images.length
        ? album.images
      : album.artwork
        ? [{ url: album.artwork, width: null, height: null }]
        : [];

    return {
      provider: this.id,
      available: images.length > 0,
      images: images.map((image) => ({
        url: image.url,
        width: image.width ?? null,
        height: image.height ?? null
      }))
    };
  }
}

export const spotifyArtworkProvider = new SpotifyArtworkProvider();
