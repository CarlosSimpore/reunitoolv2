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

/** Returns seconds only for a real, usable timestamp. Invalid values never seek to zero. */
export function timestampSeconds(value: string | number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  const parts = value.trim().split(':');
  if ((parts.length !== 2 && parts.length !== 3) || parts.some(p => !/^\d+$/.test(p))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(1).some(n => n >= 60)) return null;
  return numbers.reduce((total, n) => total * 60 + n, 0);
}

/** A raw transcript remains intact when matched; no speaker or timestamp is inferred. */
export function filterTranscript(text: string, query: string): string | null {
  const needle = query.trim().toLocaleLowerCase('fr');
  return !needle || text.toLocaleLowerCase('fr').includes(needle) ? text : null;
}
