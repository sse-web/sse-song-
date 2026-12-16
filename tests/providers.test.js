import test from 'node:test';
import assert from 'node:assert/strict';
import { LrclibProvider } from '../src/providers/lyrics/lrclib.provider.js';
import { SpotifyArtworkProvider } from '../src/providers/artwork/spotify-artwork.provider.js';
import { UnconfiguredAudioProvider } from '../src/providers/audio/unconfigured-audio.provider.js';

const track = {
  title: 'Example Song',
  artists: [{ name: 'Example Artist' }],
  album: { name: 'Example Album' },
  durationMs: 180000
};

test('LRCLIB provider returns normalized plain and synced lyrics', async () => {
  let requestedUrl;
  const provider = new LrclibProvider({
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return new Response(JSON.stringify({
        trackName: 'Example Song', artistName: 'Example Artist', albumName: 'Example Album',
        duration: 180, plainLyrics: 'First line', syncedLyrics: '[00:01.00]First line', instrumental: false
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
  });
  const result = await provider.search(track);
  assert.match(requestedUrl, /track_name=Example\+Song/);
  assert.equal(result.plainLyrics, 'First line');
  assert.equal(result.syncedLyrics, '[00:01.00]First line');
  assert.equal(result.match.title, true);
});

test('LRCLIB provider returns null when no lyrics match', async () => {
  const provider = new LrclibProvider({ fetchImpl: async () => new Response('', { status: 404 }) });
  assert.equal(await provider.search(track), null);
});

test('Spotify artwork provider returns artwork variants', async () => {
  const provider = new SpotifyArtworkProvider();
  const result = await provider.getArtwork({ album: { images: [{ url: 'https://example.com/cover.jpg', width: 640, height: 640 }] } });
  assert.equal(result.available, true);
  assert.equal(result.images[0].width, 640);
});

test('audio provider is safely unavailable until an authorized source is configured', async () => {
  const provider = new UnconfiguredAudioProvider();
  assert.equal(provider.capabilities.download, false);
  await assert.rejects(provider.search(track), { code: 'AUDIO_PROVIDER_NOT_CONFIGURED' });
});
