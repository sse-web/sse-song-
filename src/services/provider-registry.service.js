import { lrclibProvider } from '../providers/lyrics/lrclib.provider.js';
import { spotifyArtworkProvider } from '../providers/artwork/spotify-artwork.provider.js';
import { unconfiguredAudioProvider } from '../providers/audio/unconfigured-audio.provider.js';

export function getProviderStatus() {
  return {
    lyrics: [{ id: lrclibProvider.id, name: lrclibProvider.name, configured: true, capabilities: lrclibProvider.capabilities }],
    artwork: [{ id: spotifyArtworkProvider.id, name: spotifyArtworkProvider.name, configured: true }],
    audio: [{ id: unconfiguredAudioProvider.id, name: unconfiguredAudioProvider.name, configured: false, capabilities: unconfiguredAudioProvider.capabilities }]
  };
}
