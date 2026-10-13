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
    created_at: string;
  }[];
  is_pending?: boolean;
  submitted_at?: string;
  error_message?: string;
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
