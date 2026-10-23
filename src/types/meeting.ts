export type MeetingPlatform = 'google_meet' | 'zoom' | 'teams' | 'uploaded_audio' | 'physical' | 'other';

/**
 * Backend status. The real pipeline (n8n) only exposes a global state, so the UI
 * only distinguishes processing / completed / failed. The finer-grained values are
 * kept for compatibility with demo fixtures and are rendered as "Processing".
 */
export type MeetingStatus =
  | 'uploading'
  | 'processing'
  | 'transcribing'
  | 'analyzing'
  | 'generating_document'
  | 'completed'
  | 'failed';

export type CaptureMode = 'audio' | 'video';

/** Where the meeting content came from. 'unknown' when the backend does not say. */
export type MeetingSource =
  | 'audio_recording'
  | 'video_recording'
  | 'imported_audio'
  | 'imported_video'
  | 'transcript_import'
  | 'unknown';

export type DocumentType =
  | 'REUNION_STANDARD'
  | 'CASEM_SOLENNEL'
  | 'RAPPORT_AMENDEMENTS';

export interface Decision {
  id?: string;
  theme?: string;
  decision: string;
  impact?: string;
}

export interface Recommendation {
  id: string;
  responsible?: string;
  recommendation: string;
  due_date?: string;
  priority?: 'P1' | 'P2' | 'P3' | string;
  /** Only set when the backend (or demo data) actually provides it. */
  status?: 'todo' | 'done';
}

export interface Amendment {
  number?: number;
  category?: string;
  issue?: string;
  decision?: string;
  impact?: string;
  responsible?: string;
  priority?: string;
}

/**
 * Transcript segment. speaker / timestamp are OPTIONAL: they are only displayed
 * when the backend provides them. They must never be invented by the frontend.
 */
export interface TranscriptSegment {
  speaker?: string;
  timestamp?: string;
  /** Legacy field name used by demo fixtures. */
  time?: string;
  timestampSeconds?: number;
  text: string;
}

/** @deprecated use TranscriptSegment */
export type SpeakerSegment = TranscriptSegment;

export interface GeneratedDocument {
  id: string;
  meeting_id: string;
  title: string;
  type: DocumentType;
  label: string;
  document_url: string;
  status: 'ready' | 'generating' | 'failed';
  created_at: string;
  pages_count?: number;
}

export interface ProcessingJob {
  job_id: string;
  meeting_id: string;
  status: MeetingStatus;
  progress_percent: number;
  current_step: string;
  created_at: string;
  error?: string;
}

export interface Meeting {
  id: string;
  /** Reunitool canonical meeting id sent to n8n (session_id). */
  session_id?: string;
  /** Generic external id. */
  external_meeting_id?: string;
  title: string;
  /** ISO date (YYYY-MM-DD) or '' when unknown. */
  date: string;
  time?: string;
  duration_minutes?: number;
  channel?: string;
  platform: MeetingPlatform;
  organizer?: string;
  president?: string;
  secretary?: string;
  location?: string;
  participants: string[];
  summary: string;
  executive_summary?: string;
  /** Raw transcript text (may be the only transcript form available). */
  transcript: string;
  transcript_segments?: TranscriptSegment[];
  decisions: Decision[];
  recommendations: Recommendation[];
  amendments?: Amendment[];
  document_url?: string;
  document_type?: DocumentType;
  confidential: boolean;
  status: MeetingStatus;
  created_at: string;
  recording_url?: string;
  source?: MeetingSource;
  capture_mode?: CaptureMode;
  /** Server-provided document revision; never inferred from the list position. */
  compte_rendu_version?: number;
  /** Canonical business status */
  statut?: CanonicalMeetingStatus | string;
  ordre_du_jour?: string;
  /** Document template assigned to this meeting */
  document_template_id?: string;
  template?: {
    id: string;
    name: string;
    document_type: string;
    storage_url: string;
  };
  /** Attached files (audio, photos, documents) strictly bound to this meeting */
  files?: {
    id: string;
    nom_fichier: string;
    type_fichier: string;
    storage_url: string;
    taille_octets?: number;
    mime_type?: string;
    inclure_ia?: boolean;
    created_at: string;
  }[];
  is_pending?: boolean;
  submitted_at?: string;
  error_message?: string;
}

export type CanonicalMeetingStatus =
  | 'BROUILLON'
  | 'EN_ATTENTE_IA'
  | 'TRAITEMENT_IA'
  | 'A_REVISER'
  | 'EN_VALIDATION'
  | 'VALIDE'
  | 'ARCHIVE'
  | 'ECHEC_IA';

export interface AuditEvent {
  id: string;
  reunion_id?: string;
  organisation_id: string;
  utilisateur_id?: string;
  utilisateur_nom?: string;
  utilisateur_email?: string;
  type_action: string;
  description: string;
  details?: Record<string, any>;
  created_at: string;
}

export function getMeetingStatusLabel(status: string | undefined): string {
  if (!status) return 'Inconnu';
  switch (status) {
    case 'BROUILLON':
      return 'Brouillon';
    case 'EN_ATTENTE_IA':
      return 'En attente de traitement';
    case 'TRAITEMENT_IA':
    case 'processing':
    case 'uploading':
    case 'transcribing':
    case 'analyzing':
    case 'generating_document':
      return 'Traitement en cours';
    case 'A_REVISER':
      return 'À réviser';
    case 'EN_VALIDATION':
      return 'En validation';
    case 'VALIDE':
      return 'Validé';
    case 'completed':
      return 'Prêt à relire';
    case 'ARCHIVE':
      return 'Archivé';
    case 'ECHEC_IA':
    case 'failed':
      return 'Échec';
    default:
      return status;
  }
}

export function getMeetingStatusBadgeClass(status: string | undefined): string {
  switch (status) {
    case 'VALIDE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
    case 'A_REVISER':
    case 'completed':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    case 'EN_VALIDATION':
      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
    case 'TRAITEMENT_IA':
    case 'processing':
    case 'uploading':
    case 'transcribing':
    case 'analyzing':
    case 'generating_document':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800 animate-pulse';
    case 'EN_ATTENTE_IA':
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    case 'BROUILLON':
      return 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700';
    case 'ARCHIVE':
      return 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700';
    case 'ECHEC_IA':
    case 'failed':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300';
  }
}

export interface UpcomingMeeting {
  id: string;
  title: string;
  time_start: string;
  time_end: string;
  platform: MeetingPlatform;
  meeting_url: string;
  participants: string[];
  is_ready_to_record: boolean;
}

export interface FilterOptions {
  search?: string;
  platform?: MeetingPlatform | 'all';
  status?: 'all' | 'ready' | 'processing' | 'failed';
  confidential?: 'all' | 'confidential_only' | 'standard';
  dateRange?: string;
}

export const PROCESSING_STATUSES: MeetingStatus[] = [
  'uploading',
  'processing',
  'transcribing',
  'analyzing',
  'generating_document'
];

export function isProcessingStatus(status: MeetingStatus): boolean {
  return PROCESSING_STATUSES.includes(status);
}
