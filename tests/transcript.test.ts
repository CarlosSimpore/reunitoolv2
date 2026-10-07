import test from 'node:test';
import assert from 'node:assert/strict';
import { getTranscriptView, segmentTimestamp } from '../src/lib/transcript';

test('Transcript View - uses segments when present', () => {
  const meeting = {
    transcript: 'Texte complet brut',
    transcript_segments: [
      { speaker: 'Carlos', text: 'Bonjour à tous.', timestamp: '00:05' },
      { text: 'Deuxième intervention sans locuteur.', timestamp: '00:15' }
    ]
  };

  const view = getTranscriptView(meeting);
  assert.equal(view.kind, 'segments');
  if (view.kind === 'segments') {
    assert.equal(view.segments.length, 2);
    assert.equal(view.segments[0].speaker, 'Carlos');
    assert.equal(view.segments[1].speaker, undefined);
  }
});

test('Transcript View - falls back to raw text without inventing speakers or timestamps', () => {
  const meeting = {
    transcript: 'Ceci est une transcription brute sans segmentation locuteur.',
    transcript_segments: []
  };

  const view = getTranscriptView(meeting);
  assert.equal(view.kind, 'raw');
  if (view.kind === 'raw') {
    assert.equal(view.text, 'Ceci est une transcription brute sans segmentation locuteur.');
  }
});

test('Transcript View - returns empty when no transcript exists', () => {
  const meeting = {
    transcript: '',
    transcript_segments: undefined
  };

  const view = getTranscriptView(meeting);
  assert.equal(view.kind, 'empty');
});

test('Transcript View - extracts timestamp cleanly', () => {
  assert.equal(segmentTimestamp({ text: 'test', timestamp: '01:23' }), '01:23');
  assert.equal(segmentTimestamp({ text: 'test', time: '02:45' }), '02:45');
  assert.equal(segmentTimestamp({ text: 'test' }), undefined);
});

