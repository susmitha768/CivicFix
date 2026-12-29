import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionToken, hashPassword, verifyPassword, verifySessionToken } from './security.js';

const adminId = '93b1a534-5a77-4cc7-9245-c63a1e04de99';

test('password hashes are salted and verify without storing the original password', async () => {
  const password = 'Correct Horse Battery Staple 8!';
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, password);
  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword('incorrect password', firstHash), false);
  assert.equal(await verifyPassword(password, 'not-a-valid-hash'), false);
});

test('session token validates issuer, signature, subject, and expiration', () => {
  process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';
  const now = 1_800_000_000;
  const token = createSessionToken(adminId, now);

  assert.equal(verifySessionToken(token, now)?.sub, adminId);
  assert.equal(verifySessionToken(token, now + 15 * 60), null);
  assert.equal(verifySessionToken(`${token.slice(0, -1)}x`, now), null);
  assert.equal(verifySessionToken('not-a-token', now), null);
});

test('session creation rejects missing or weak signing secrets', () => {
  const originalSecret = process.env.JWT_SECRET;
  try {
    delete process.env.JWT_SECRET;
    assert.throws(() => createSessionToken(adminId), /at least 32 characters/);
    process.env.JWT_SECRET = 'too-short';
    assert.throws(() => createSessionToken(adminId), /at least 32 characters/);
    process.env.JWT_SECRET = 'replace-with-a-long-random-secret-before-authentication-is-added';
    assert.throws(() => createSessionToken(adminId), /at least 32 characters/);
  } finally {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});
