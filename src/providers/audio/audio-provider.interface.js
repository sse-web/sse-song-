/**
 * Contract for audio sources that explicitly authorize downloading and the intended use.
 * Implementations must not extract Spotify-protected streams or bypass access controls.
 */
export class AudioProvider {
  constructor({ id, name }) {
    if (new.target === AudioProvider) throw new TypeError('AudioProvider is an abstract class');
    this.id = id;
    this.name = name;
  }

  get capabilities() {
    return { search: false, download: false, formats: [] };
  }

  async search(_track) {
    throw new Error(`${this.constructor.name}.search() must be implemented`);
  }

  async download(_source, _options = {}) {
    throw new Error(`${this.constructor.name}.download() must be implemented`);
  }
}
