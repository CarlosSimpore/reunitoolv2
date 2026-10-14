import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import type { CaptureMode, MeetingPlatform, MeetingSource } from '../src/types/meeting';
import { JsonFile } from './json-file';

/** A meeting forwarded to n8n for which the database may not have completed processing yet. */
export interface PendingJob {
  meeting_id: string;
  upload_id?: string;
  title: string;
  platform: MeetingPlatform;
  source: MeetingSource;
  capture_mode?: CaptureMode;
  confidential: boolean;
  submitted_at: string;
}

const JOB_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class JobStore {
  private readonly file: JsonFile<{ jobs: PendingJob[] }>;

  constructor(dataDir: string) {
    this.file = new JsonFile(path.join(dataDir, 'pending-jobs.json'), { jobs: [] });
  }

  list(now = Date.now()): PendingJob[] {
    const jobs = this.file.read().jobs;
    const fresh = jobs.filter(j => now - Date.parse(j.submitted_at) < JOB_TTL_MS);
    if (fresh.length !== jobs.length) this.file.write({ jobs: fresh });
    return fresh;
  }

  get(meetingId: string): PendingJob | undefined {
    return this.list().find(j => j.meeting_id === meetingId);
  }

  findByUploadId(uploadId: string): PendingJob | undefined {
    return this.list().find(j => j.upload_id === uploadId);
  }

  add(job: PendingJob): void {
    const jobs = this.list().filter(j => j.meeting_id !== job.meeting_id);
    jobs.push(job);
    this.file.write({ jobs });
  }

  delete(meetingId: string): void {
    const jobs = this.list().filter(j => j.meeting_id !== meetingId);
    this.file.write({ jobs });
  }

  removeMany(meetingIds: Set<string>): void {
    if (!meetingIds.size) return;
    this.file.write({ jobs: this.list().filter(j => !meetingIds.has(j.meeting_id)) });
  }
}

/** Server side of the chunked (video) upload: batches appended in order to one file on disk. */
export interface UploadSession {
  session_id: string;
  token_id: string;
  capture_mode: CaptureMode;
  mime_type: string;
  meeting_id: string;
  next_chunk_index: number;
  batches_received: number;
  bytes: number;
  created_at: string;
  forwarded: boolean;
}

export const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{8,80}$/;

export class UploadSessionStore {
  readonly dir: string;

  constructor(dataDir: string) {
    this.dir = path.join(dataDir, 'sessions');
    fs.mkdirSync(this.dir, { recursive: true });
  }

  private metaPath(id: string) {
    if (!SESSION_ID_PATTERN.test(id)) throw new Error('Invalid session id');
    return path.join(this.dir, `${id}.json`);
  }

  dataPath(id: string) {
    if (!SESSION_ID_PATTERN.test(id)) throw new Error('Invalid session id');
    return path.join(this.dir, `${id}.media`);
  }

  get(id: string): UploadSession | null {
    try {
      return JSON.parse(fs.readFileSync(this.metaPath(id), 'utf8'));
    } catch {
      return null;
    }
  }

  save(session: UploadSession): void {
    fs.writeFileSync(this.metaPath(session.session_id), JSON.stringify(session), { mode: 0o600 });
  }

  /** Streams the batch file onto the end of the session file (no full load in RAM). */
  async append(id: string, batchFilePath: string): Promise<void> {
    await pipeline(fs.createReadStream(batchFilePath), fs.createWriteStream(this.dataPath(id), { flags: 'a' }));
  }

  removeData(id: string): void {
    fs.rmSync(this.dataPath(id), { force: true });
  }
}
