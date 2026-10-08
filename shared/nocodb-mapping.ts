/**
 * NocoDB -> Reunitool mapping. Runs on the SERVER only (the browser never talks to NocoDB).
 *
 * Rules:
 *  - never invent business content (no fake participants, dates, speakers, timestamps);
 *  - tolerate JSON stored as string or as array;
 *  - external field names are mapped to domain models cleanly.
 */
import type {
  CaptureMode,
  Decision,
  Meeting,
  MeetingPlatform,
  MeetingSource,
  MeetingStatus,
  Recommendation,
  TranscriptSegment
} from '../src/types/meeting';

export type NocoDbRawRecord = Record<string, unknown>;

function str(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function pick(record: NocoDbRawRecord, ...keys: string[]): unknown {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

function parseArray(value: unknown): unknown[] {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === 'object') {
        // Accept { items: [...] } / { decisions: [...] } style wrappers
        const firstArray = Object.values(parsed).find(Array.isArray);
        return (firstArray as unknown[]) || [];
      }
    } catch {
      return [];
    }
  }
  return [];
}

export function isSafeHttpUrl(value: unknown): value is string {
  const s = str(value);
  if (!s) return false;
  try {
    const url = new URL(s);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizePlatform(raw?: unknown): MeetingPlatform {
  const p = (str(raw) || '').toLowerCase();
  if (!p) return 'other';
  if (p.includes('meet')) return 'google_meet';
  if (p.includes('zoom')) return 'zoom';
  if (p.includes('team')) return 'teams';
  if (p.includes('physical') || p.includes('presentiel') || p.includes('présentiel')) return 'physical';
  if (p.includes('upload') || p.includes('import')) return 'uploaded_audio';
  return 'other';
}

const COMPLETED = ['completed', 'complete', 'done', 'ready', 'pret', 'prêt', 'termine', 'terminé', 'valide', 'validé', 'genere', 'généré', 'success'];
const FAILED = ['failed', 'error', 'erreur', 'echec', 'échec'];

export function normalizeStatus(raw: unknown, hasResult: boolean): MeetingStatus {
  const s = (str(raw) || '').toLowerCase();
  if (!s) return hasResult ? 'completed' : 'processing';
  if (COMPLETED.includes(s)) return 'completed';
  if (FAILED.includes(s)) return 'failed';
  return 'processing';
}

export function deriveMeetingSource(source?: unknown, captureMode?: unknown): MeetingSource {
  const s = (str(source) || '').toLowerCase();
  const c = (str(captureMode) || '').toLowerCase();
  const known: MeetingSource[] = ['audio_recording', 'video_recording', 'imported_audio', 'imported_video', 'transcript_import'];
  if ((known as string[]).includes(s)) return s as MeetingSource;
  if (s.includes('transcript')) return 'transcript_import';
  const mode: CaptureMode | undefined = c === 'video' ? 'video' : c === 'audio' ? 'audio' : undefined;
  if (!mode) return 'unknown';
  if (s === 'chrome_extension' || s === 'extension') return mode === 'video' ? 'video_recording' : 'audio_recording';
  if (s === 'web_upload' || s === 'upload') return mode === 'video' ? 'imported_video' : 'imported_audio';
  return 'unknown';
}

function normalizeParticipants(value: unknown): string[] {
  if (!value) return [];
  let items: unknown[];
  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === 'string') {
    const parsed = parseArray(value);
    items = parsed.length ? parsed : value.split(/[,;\n]/);
  } else {
    return [];
  }
  return items
    .map(item => {
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        return str(o.name ?? o.nom ?? o.email);
      }
      return str(item);
    })
    .filter((p): p is string => Boolean(p));
}

function normalizeDecisions(value: unknown): Decision[] {
  return parseArray(value)
    .map((item, i): Decision | null => {
      if (typeof item === 'string') return item.trim() ? { id: `dec-${i + 1}`, decision: item.trim() } : null;
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const decision = str(o.decision ?? o.Decision ?? o.texte ?? o.description ?? o.text);
      if (!decision) return null;
      return {
        id: str(o.id) || `dec-${i + 1}`,
        theme: str(o.theme ?? o.thème ?? o.Theme),
        decision,
        impact: str(o.impact ?? o.Impact)
      };
    })
    .filter((d): d is Decision => d !== null);
}

function normalizeRecommendations(value: unknown): Recommendation[] {
  return parseArray(value)
    .map((item, i): Recommendation | null => {
      if (typeof item === 'string') return item.trim() ? { id: `rec-${i + 1}`, recommendation: item.trim() } : null;
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const recommendation = str(o.recommendation ?? o.recommandation ?? o.action ?? o.texte ?? o.description ?? o.text);
      if (!recommendation) return null;
      const rawStatus = (str(o.status ?? o.statut) || '').toLowerCase();
      return {
        id: str(o.id) || `rec-${i + 1}`,
        recommendation,
        responsible: str(o.responsible ?? o.responsable ?? o.Responsable ?? o.owner),
        due_date: str(o.due_date ?? o.echeance ?? o.échéance ?? o.deadline),
        priority: str(o.priority ?? o.priorite ?? o.priorité),
        status: rawStatus === 'done' || rawStatus === 'fait' ? 'done' : rawStatus === 'todo' ? 'todo' : undefined
      };
    })
    .filter((r): r is Recommendation => r !== null);
}

function normalizeSegments(value: unknown): TranscriptSegment[] | undefined {
  const segments = parseArray(value)
    .map((item): TranscriptSegment | null => {
      if (!item || typeof item !== 'object') return null;
      const o = item as Record<string, unknown>;
      const text = str(o.text ?? o.texte);
      if (!text) return null;
      return {
        text,
        speaker: str(o.speaker ?? o.locuteur),
        timestamp: str(o.timestamp ?? o.time ?? o.start)
      };
    })
    .filter((s): s is TranscriptSegment => s !== null);
  return segments.length ? segments : undefined;
}

export function mapNocoDbRecordToMeeting(record: NocoDbRawRecord): Meeting {
  const summary = str(pick(record, 'Synthese', 'Synthèse', 'summary', 'Summary')) || '';
  const documentUrl = pick(record, 'lien_docs', 'Lien_Docs', 'document_url', 'Document_Url');
  const createdAt = str(pick(record, 'CreatedAt', 'created_at')) || '';
  const captureMode = str(pick(record, 'capture_mode', 'Capture_Mode'));

  return {
    id: str(pick(record, 'Id', 'id')) || str(record.session_id) || '',
    session_id: str(pick(record, 'session_id', 'Session_Id')),
    external_meeting_id: str(pick(record, 'External_Meeting_Id', 'external_meeting_id', 'external_id', 'Tldv_Meeting_Id', 'tldv_meeting_id')),
    title: str(pick(record, 'Titre', 'title', 'Title')) || 'Untitled meeting',
    date: str(record.Date_Seance) || createdAt.slice(0, 10),
    channel: str(record.Canal),
    platform: normalizePlatform(pick(record, 'Plateforme', 'platform')),
    participants: normalizeParticipants(pick(record, 'Participants', 'participants')),
    summary,
    transcript: str(pick(record, 'Transcription', 'transcription', 'Transcript', 'transcript')) || '',
    transcript_segments: normalizeSegments(pick(record, 'Transcript_Segments', 'transcript_segments', 'Segments')),
    decisions: normalizeDecisions(pick(record, 'Decisions', 'Décisions', 'decisions')),
    recommendations: normalizeRecommendations(pick(record, 'recommandations', 'Recommandations', 'recommendations')),
    amendments: parseArray(record.Amendements) as Meeting['amendments'],
    confidential: Boolean(record.Is_Confidentiel) && record.Is_Confidentiel !== '0' && record.Is_Confidentiel !== 'false',
    status: normalizeStatus(pick(record, 'statut', 'Statut', 'status'), Boolean(summary || documentUrl)),
    document_url: isSafeHttpUrl(documentUrl) ? (documentUrl as string).trim() : undefined,
    created_at: createdAt,
    source: deriveMeetingSource(pick(record, 'source', 'Source'), captureMode),
    capture_mode: captureMode === 'video' ? 'video' : captureMode === 'audio' ? 'audio' : undefined,
    error_message: str(pick(record, 'error_message', 'Erreur'))
  };
}
