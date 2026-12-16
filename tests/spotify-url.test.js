import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpotifyUrl } from '../src/utils/spotify-url.js';

test('parses a Spotify track URL', () => {
  assert.deepEqual(parseSpotifyUrl('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc'), {
    type: 'track', id: '4uLU6hMCjMI75M1A2tKUQC', url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'
  });
});

test('parses album and playlist URLs', () => {
  assert.equal(parseSpotifyUrl('https://open.spotify.com/album/4uLU6hMCjMI75M1A2tKUQC').type, 'album');
  assert.equal(parseSpotifyUrl('https://open.spotify.com/playlist/4uLU6hMCjMI75M1A2tKUQC').type, 'playlist');
});

test('rejects non-Spotify URLs', () => {
  assert.throws(() => parseSpotifyUrl('https://example.com/track/4uLU6hMCjMI75M1A2tKUQC'), { code: 'UNSUPPORTED_URL' });
});

test('rejects malformed Spotify IDs', () => {
  assert.throws(() => parseSpotifyUrl('https://open.spotify.com/track/not-a-valid-id'), { code: 'UNSUPPORTED_SPOTIFY_RESOURCE' });
});
