import { spotifyMetadataService } from '../services/spotify-metadata.service.js';
import { parseSpotifyUrl } from '../utils/spotify-url.js';

export const resolveSpotifyUrl = async (req, res) => {
  const resource = parseSpotifyUrl(req.body.url);
  const data = await spotifyMetadataService.resolve(resource);
  res.status(200).json({ success: true, resource, data });
};

export const getTrack = async (req, res) => {
  const data = await spotifyMetadataService.getTrack(req.params.id);
  res.status(200).json({ success: true, data });
};

export const getAlbum = async (req, res) => {
  const data = await spotifyMetadataService.getAlbum(req.params.id);
  res.status(200).json({ success: true, data });
};

export const getPlaylist = async (req, res) => {
  const data = await spotifyMetadataService.getPlaylist(req.params.id);
  res.status(200).json({ success: true, data });
};
