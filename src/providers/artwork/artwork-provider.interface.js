/** Provider contract for album/track artwork metadata. */
export class ArtworkProvider {
  constructor({ id, name }) {
    if (new.target === ArtworkProvider) throw new TypeError('ArtworkProvider is an abstract class');
    this.id = id;
    this.name = name;
  }

  async getArtwork(_track) {
    throw new Error(`${this.constructor.name}.getArtwork() must be implemented`);
  }
}
