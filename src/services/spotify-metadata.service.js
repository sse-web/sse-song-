import { spotifyClient } from '../providers/spotify/spotify.client.js';
import { env } from '../config/env.js';

const normalizeImages = (images = []) => images.map((image) => ({ url: image.url, width: image.width ?? null, height: image.height ?? null }));
const imageUrl = (images = []) => images[0]?.url ?? null;
const artists = (items = []) => items.map((artist) => ({ id: artist.id, name: artist.name, spotifyUrl: artist.external_urls?.spotify ?? null }));

function normalizeTrack(track) {
  return {
    id: track.id,
    type: 'track',
    title: track.name,
    artists: artists(track.artists),
    album: track.album ? {
      id: track.album.id,
      name: track.album.name,
      releaseDate: track.album.release_date ?? null,
      artwork: imageUrl(track.album.images),
      artworkImages: normalizeImages(track.album.images),
      spotifyUrl: track.album.external_urls?.spotify ?? null
    } : null,
    durationMs: track.duration_ms ?? null,
    explicit: track.explicit ?? null,
    trackNumber: track.track_number ?? null,
    discNumber: track.disc_number ?? null,
    isrc: track.external_ids?.isrc ?? null,
    previewUrl: track.preview_url ?? null,
    popularity: track.popularity ?? null,
    spotifyUrl: track.external_urls?.spotify ?? null
  };
}

export class SpotifyMetadataService {
  async getTrack(id) {
    const track = await spotifyClient.request(`/tracks/${id}`, { query: { market: env.SPOTIFY_MARKET } });
    return normalizeTrack(track);
  }

  async getAlbum(id) {
    const album = await spotifyClient.request(`/albums/${id}`, { query: { market: env.SPOTIFY_MARKET } });
    const tracks = (album.tracks?.items ?? []).map((track) => ({
      id: track.id,
      title: track.name,
      artists: artists(track.artists),
      durationMs: track.duration_ms ?? null,
      trackNumber: track.track_number ?? null,
      explicit: track.explicit ?? null,
      spotifyUrl: track.external_urls?.spotify ?? null
    }));
    return {
      id: album.id,
      type: 'album',
      title: album.name,
      artists: artists(album.artists),
      artwork: imageUrl(album.images),
      artworkImages: normalizeImages(album.images),
      releaseDate: album.release_date ?? null,
      releaseDatePrecision: album.release_date_precision ?? null,
      totalTracks: album.total_tracks ?? tracks.length,
      albumType: album.album_type ?? null,
      label: album.label ?? null,
      copyrights: album.copyrights ?? [],
      tracks,
      spotifyUrl: album.external_urls?.spotify ?? null
    };
  }

  async getPlaylist(id) {
    const playlist = await spotifyClient.request(`/playlists/${id}`, {
      query: { market: env.SPOTIFY_MARKET, fields: 'id,name,description,images,owner,public,collaborative,external_urls,tracks(total,items(track(id,name,artists,duration_ms,track_number,explicit,external_urls,album(name,images,release_date))))' }
    });
    const items = playlist.tracks?.items ?? [];
    return {
      id: playlist.id,
      type: 'playlist',
      title: playlist.name,
      description: playlist.description ?? '',
      artwork: imageUrl(playlist.images),
      artworkImages: normalizeImages(playlist.images),
      owner: playlist.owner ? { id: playlist.owner.id, name: playlist.owner.display_name ?? null } : null,
      public: playlist.public ?? null,
      collaborative: playlist.collaborative ?? false,
      totalTracks: playlist.tracks?.total ?? items.length,
      tracks: items.filter((item) => item.track).map(({ track }) => ({
        id: track.id,
        title: track.name,
        artists: artists(track.artists),
        durationMs: track.duration_ms ?? null,
        trackNumber: track.track_number ?? null,
        explicit: track.explicit ?? null,
        album: track.album ? { name: track.album.name, artwork: imageUrl(track.album.images), artworkImages: normalizeImages(track.album.images), releaseDate: track.album.release_date ?? null } : null,
        spotifyUrl: track.external_urls?.spotify ?? null
      })),
      spotifyUrl: playlist.external_urls?.spotify ?? null
    };
  }

  async resolve(resource) {
    switch (resource.type) {
      case 'track': return this.getTrack(resource.id);
      case 'album': return this.getAlbum(resource.id);
      case 'playlist': return this.getPlaylist(resource.id);
      default: throw new Error(`Unsupported Spotify resource type: ${resource.type}`);
    }
  }
}

export const spotifyMetadataService = new SpotifyMetadataService();
