import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedMime,
  normalizeMime,
  sniffContainer,
  containerMatchesMime,
  captureModeForMime
} from '../server/media';

test('Media MIME - validates allowed audio and video MIME types', () => {
  // Allowed
  assert.equal(isAllowedMime('audio/webm;codecs=opus'), true);
  assert.equal(isAllowedMime('audio/webm'), true);
  assert.equal(isAllowedMime('video/webm;codecs=vp9,opus'), true);
  assert.equal(isAllowedMime('video/webm;codecs=vp8,opus'), true);
  assert.equal(isAllowedMime('video/webm'), true);
  assert.equal(isAllowedMime('audio/mp4'), true);
  assert.equal(isAllowedMime('audio/mpeg'), true);
  assert.equal(isAllowedMime('audio/ogg'), true);

  // Rejected
  assert.equal(isAllowedMime('application/pdf'), false);
  assert.equal(isAllowedMime('image/png'), false);
  assert.equal(isAllowedMime('text/plain'), false);
  assert.equal(isAllowedMime(''), false);
});

test('Media MIME - normalizes and derives capture mode', () => {
  assert.equal(normalizeMime('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeMime('video/webm;codecs=vp9,opus'), 'video/webm');
  assert.equal(normalizeMime('audio/x-m4a'), 'audio/mp4');

  assert.equal(captureModeForMime('audio/webm'), 'audio');
  assert.equal(captureModeForMime('video/webm'), 'video');
  assert.equal(captureModeForMime('video/mp4'), 'video');
});

test('Media MIME - sniffs WebM container magic bytes correctly', () => {
  // WebM magic bytes: 0x1A 0x45 0xDF 0xA3
  const webmHeader = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x00, 0x00]);
  assert.equal(sniffContainer(webmHeader), 'webm');
  assert.equal(containerMatchesMime('webm', 'audio/webm'), true);
  assert.equal(containerMatchesMime('webm', 'video/webm'), true);
  assert.equal(containerMatchesMime('webm', 'audio/mpeg'), false);

  // Ogg magic bytes: 'OggS'
  const oggHeader = new Uint8Array([0x4f, 0x67, 0x67, 0x53]);
  assert.equal(sniffContainer(oggHeader), 'ogg');
  assert.equal(containerMatchesMime('ogg', 'audio/ogg'), true);
});

