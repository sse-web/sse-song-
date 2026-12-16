import { AudioProvider } from './audio-provider.interface.js';
import { ApiError } from '../../utils/api-error.js';

/** Safe default until a separately licensed audio source is configured. */
export class UnconfiguredAudioProvider extends AudioProvider {
  constructor() {
    super({ id: 'authorized-audio', name: 'Authorized audio source (not configured)' });
  }

  get capabilities() {
    return { search: false, download: false, formats: [], configured: false };
  }

  async search() {
    throw new ApiError(503, 'AUDIO_PROVIDER_NOT_CONFIGURED', 'No authorized downloadable audio provider is configured.');
  }

  async download() {
    throw new ApiError(503, 'AUDIO_PROVIDER_NOT_CONFIGURED', 'No authorized downloadable audio provider is configured.');
  }
}

export const unconfiguredAudioProvider = new UnconfiguredAudioProvider();
