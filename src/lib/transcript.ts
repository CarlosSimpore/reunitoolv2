import type { Meeting, TranscriptSegment } from '../types/meeting';

export type TranscriptView =
  | { kind: 'segments'; segments: TranscriptSegment[] }
  | { kind: 'raw'; text: string }
  | { kind: 'empty' };

/**
 * Decide how to render a transcript.
 * - segments only when the backend actually returned segments with text;
 * - otherwise the raw text as-is (no speaker / timestamp is ever invented);
 * - otherwise empty.
 */
export function getTranscriptView(meeting: Pick<Meeting, 'transcript' | 'transcript_segments'>): TranscriptView {
  const segments = (meeting.transcript_segments || []).filter(s => s && typeof s.text === 'string' && s.text.trim());
  if (segments.length > 0) return { kind: 'segments', segments };
  const text = (meeting.transcript || '').trim();
  if (text) return { kind: 'raw', text };
  return { kind: 'empty' };
}

export function segmentTimestamp(segment: TranscriptSegment): string | undefined {
  return segment.timestamp || segment.time || undefined;
}
