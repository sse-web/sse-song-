import test from 'node:test';
import assert from 'node:assert/strict';
import { getAudioFormat, normalizeOutputFormat } from '../src/processors/audio-format.js';

test('detects common audio extensions and MIME types', () => {
  assert.deepEqual(getAudioFormat('/tmp/song.MP3'), { extension: 'mp3', mimeType: 'audio/mpeg' });
  assert.deepEqual(getAudioFormat('/tmp/song.flac'), { extension: 'flac', mimeType: 'audio/flac' });
});

test('allows only supported output formats', () => {
  for (const format of ['mp3', 'flac', 'wav', 'm4a']) assert.equal(normalizeOutputFormat(format), format);
  assert.throws(() => normalizeOutputFormat('exe'), { code: 'UNSUPPORTED_AUDIO_FORMAT', statusCode: 400 });
});
