import { spotifyMetadataService } from '../services/spotify-metadata.service.js';
import { lyricsService } from '../services/lyrics.service.js';
import { artworkService } from '../services/artwork.service.js';
import { getProviderStatus } from '../services/provider-registry.service.js';

export const getProviders = (_req, res) => {
  res.status(200).json({ success: true, providers: getProviderStatus() });
};

export const getTrackLyrics = async (req, res) => {
  const track = await spotifyMetadataService.getTrack(req.params.id);
  const lyrics = await lyricsService.findLyrics(track);
  res.status(200).json({ success: true, track: { id: track.id, title: track.title, artists: track.artists }, lyrics });
};

export const getTrackArtwork = async (req, res) => {
  const track = await spotifyMetadataService.getTrack(req.params.id);
  const artwork = await artworkService.getArtwork(track);
  res.status(200).json({ success: true, track: { id: track.id, title: track.title }, artwork });
};
