import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedMime,
  normalizeMime,
  sniffContainer,
  containerMatchesMime,
  captureModeForMime
} from '../server/media';

test('Media MIME - validates allowed audio MIME types', () => {
  // Allowed Audio
  assert.equal(isAllowedMime('audio/webm;codecs=opus'), true);
  assert.equal(isAllowedMime('audio/webm'), true);
  assert.equal(isAllowedMime('audio/mp4'), true);
  assert.equal(isAllowedMime('audio/mpeg'), true);
  assert.equal(isAllowedMime('audio/ogg'), true);
  assert.equal(isAllowedMime('audio/aac'), true);
  assert.equal(isAllowedMime('audio/x-aac'), true);
  assert.equal(isAllowedMime('audio/wav'), true);
  assert.equal(isAllowedMime('audio/x-wav'), true);

  // Rejected non-audio formats
  assert.equal(isAllowedMime('application/pdf'), false);
  assert.equal(isAllowedMime('image/png'), false);
  assert.equal(isAllowedMime('text/plain'), false);
  assert.equal(isAllowedMime(''), false);
});

test('Media MIME - normalizes and derives audio capture mode', () => {
  assert.equal(normalizeMime('audio/webm;codecs=opus'), 'audio/webm');
  assert.equal(normalizeMime('audio/x-m4a'), 'audio/mp4');
  assert.equal(normalizeMime('audio/x-aac'), 'audio/aac');
  assert.equal(normalizeMime('audio/x-wav'), 'audio/wav');

  assert.equal(captureModeForMime('audio/webm'), 'audio');
  assert.equal(captureModeForMime('audio/mp4'), 'audio');
  assert.equal(captureModeForMime('audio/aac'), 'audio');
  assert.equal(captureModeForMime('audio/wav'), 'audio');
});

test('Media MIME - sniffs WebM container magic bytes correctly', () => {
  // WebM magic bytes: 0x1A 0x45 0xDF 0xA3
  const webmHeader = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x00, 0x00]);
  assert.equal(sniffContainer(webmHeader), 'webm');
  assert.equal(containerMatchesMime('webm', 'audio/webm'), true);
  assert.equal(containerMatchesMime('webm', 'audio/mpeg'), false);

  // Ogg magic bytes: 'OggS'
  const oggHeader = new Uint8Array([0x4f, 0x67, 0x67, 0x53]);
  assert.equal(sniffContainer(oggHeader), 'ogg');
  assert.equal(containerMatchesMime('ogg', 'audio/ogg'), true);

  // ADTS AAC magic bytes: 0xFF 0xF1 (MPEG-4 AAC ADTS stream)
  const aacHeader = new Uint8Array([0xff, 0xf1, 0x50, 0x80]);
  assert.equal(sniffContainer(aacHeader), 'aac');
  assert.equal(containerMatchesMime('aac', 'audio/aac'), true);

  // MP4 container (M4A AAC): ....ftyp
  const m4aHeader = new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41]);
  assert.equal(sniffContainer(m4aHeader), 'mp4');
  assert.equal(containerMatchesMime('mp4', 'audio/mp4'), true);
  assert.equal(containerMatchesMime('mp4', 'audio/aac'), true);

  // WAV magic bytes: RIFF....WAVE
  const wavHeader = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, // RIFF
    0x24, 0x00, 0x00, 0x00,
    0x57, 0x41, 0x56, 0x45  // WAVE
  ]);
  assert.equal(sniffContainer(wavHeader), 'wav');
  assert.equal(containerMatchesMime('wav', 'audio/wav'), true);
});
