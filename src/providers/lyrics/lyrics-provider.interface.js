/**
 * Provider contract for lyrics sources.
 * Implementations must respect the source provider's terms and attribution rules.
 */
export class LyricsProvider {
  constructor({ id, name }) {
    if (new.target === LyricsProvider) throw new TypeError('LyricsProvider is an abstract class');
    this.id = id;
    this.name = name;
  }

  async search(_track) {
    throw new Error(`${this.constructor.name}.search() must be implemented`);
  }

  get capabilities() {
    return { plainLyrics: false, syncedLyrics: false };
  }
}
