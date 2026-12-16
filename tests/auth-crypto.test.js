import test from 'node:test';
import assert from 'node:assert/strict';
import { randomToken, sha256, safeEqual } from '../src/auth/crypto.js';

test('randomToken produces URL-safe high-entropy values', () => {
  const token = randomToken(32);
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.ok(token.length >= 40);
});

test('sha256 produces a stable base64url challenge', () => {
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('abcd'));
});

test('safeEqual compares equal and unequal values safely', () => {
  assert.equal(safeEqual('same', 'same'), true);
  assert.equal(safeEqual('same', 'different'), false);
  assert.equal(safeEqual('short', 'longer'), false);
});
