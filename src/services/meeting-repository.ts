import { Meeting, FilterOptions } from '../types/meeting';
import { INITIAL_MEETINGS } from './demo-data';

export interface MeetingRepository {
  list(filter?: FilterOptions): Promise<Meeting[]>;
  get(id: string): Promise<Meeting | null>;
  create(meeting: Partial<Meeting>): Promise<Meeting>;
  update(id: string, updates: Partial<Meeting>): Promise<Meeting>;
  delete(id: string): Promise<boolean>;
}

// Local storage key for persistent in-browser state during demo
const STORAGE_KEY = 'reunitool_meetings_store';

export class LocalMeetingRepository implements MeetingRepository {
  private getStorage(): Meeting[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // Fallback
    }
    // Initialize with demo data
    this.saveStorage(INITIAL_MEETINGS);
    return INITIAL_MEETINGS;
  }

  private saveStorage(meetings: Meeting[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(meetings));
    } catch {
      // Ignore quota errors
    }
  }

  async list(filter?: FilterOptions): Promise<Meeting[]> {
    let list = this.getStorage();

    if (filter) {
      if (filter.search) {
        const query = filter.search.toLowerCase().trim();
        list = list.filter(m =>
          m.title.toLowerCase().includes(query) ||
          m.summary.toLowerCase().includes(query) ||
          m.participants.some(p => p.toLowerCase().includes(query)) ||
          m.transcript.toLowerCase().includes(query)
        );
      }

      if (filter.platform && filter.platform !== 'all') {
        list = list.filter(m => m.platform === filter.platform);
      }

      if (filter.status && filter.status !== 'all') {
        if (filter.status === 'ready') {
          list = list.filter(m => m.status === 'completed');
        } else if (filter.status === 'processing') {
          list = list.filter(m =>
            ['uploading', 'processing', 'transcribing', 'analyzing', 'generating_document'].includes(m.status)
          );
        } else if (filter.status === 'failed') {
          list = list.filter(m => m.status === 'failed');
        }
      }

      if (filter.confidential && filter.confidential !== 'all') {
        if (filter.confidential === 'confidential_only') {
          list = list.filter(m => m.confidential);
        } else if (filter.confidential === 'standard') {
          list = list.filter(m => !m.confidential);
        }
      }
    }

    return [...list].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async get(id: string): Promise<Meeting | null> {
    const list = this.getStorage();
    return list.find(m => m.id === id) || null;
  }

  async create(meetingData: Partial<Meeting>): Promise<Meeting> {
    const list = this.getStorage();
    const newMeeting: Meeting = {
      id: meetingData.id || `meet-${Date.now().toString(36)}`,
      session_id: meetingData.session_id || `sess-${Date.now()}`,
      external_meeting_id: meetingData.external_meeting_id || `ext-${Date.now()}`,
      title: meetingData.title || 'Nouvelle réunion sans titre',
      date: meetingData.date || new Date().toISOString().split('T')[0],
      time: meetingData.time || new Date().toTimeString().slice(0, 5),
      duration_minutes: meetingData.duration_minutes || 25,
      channel: meetingData.channel || 'Général',
      platform: meetingData.platform || 'uploaded_audio',
      organizer: meetingData.organizer || 'Carlos Simpore',
      participants: meetingData.participants || ['Carlos Simpore'],
      summary: meetingData.summary || '',
      transcript: meetingData.transcript || '',
      transcript_segments: meetingData.transcript_segments || [],
      decisions: meetingData.decisions || [],
      recommendations: meetingData.recommendations || [],
      amendments: meetingData.amendments || [],
      document_url: meetingData.document_url,
      document_type: meetingData.document_type || 'REUNION_STANDARD',
      confidential: meetingData.confidential ?? false,
      status: meetingData.status || 'processing',
      created_at: meetingData.created_at || new Date().toISOString()
    };

    list.unshift(newMeeting);
    this.saveStorage(list);
    return newMeeting;
  }

  async update(id: string, updates: Partial<Meeting>): Promise<Meeting> {
    const list = this.getStorage();
    const index = list.findIndex(m => m.id === id);
    if (index === -1) {
      throw new Error(`Meeting with ID ${id} not found.`);
    }

    const updated = { ...list[index], ...updates };
    list[index] = updated;
    this.saveStorage(list);
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const list = this.getStorage();
    const filtered = list.filter(m => m.id !== id);
    this.saveStorage(filtered);
    return true;
  }

  resetToDefaults() {
    this.saveStorage(INITIAL_MEETINGS);
  }
}

/**
 * HttpMeetingRepository
 * Reads real meetings from the Express API (which delegates to NocoDB / pending job store).
 * No fake data fabricated.
 */
export class HttpMeetingRepository implements MeetingRepository {
  private localPending: Map<string, Meeting> = new Map();

  async list(filter?: FilterOptions): Promise<Meeting[]> {
    let list: Meeting[] = [];
    try {
      const res = await fetch('/api/meetings');
      if (res.ok) {
        const data = await res.json();
        list = Array.isArray(data) ? data : Array.isArray(data.list) ? data.list : [];
      }
    } catch {
      // Backend temporarily offline; fallback to locally pending meetings
    }

    // Merge any locally pending meetings not yet indexed by the backend
    for (const [id, m] of this.localPending.entries()) {
      if (!list.some(existing => existing.id === id || existing.session_id === id)) {
        list.unshift(m);
      }
    }

    if (filter) {
      if (filter.search) {
        const query = filter.search.toLowerCase().trim();
        list = list.filter(m =>
          m.title.toLowerCase().includes(query) ||
          (m.summary && m.summary.toLowerCase().includes(query)) ||
          m.participants.some(p => p.toLowerCase().includes(query)) ||
          (m.transcript && m.transcript.toLowerCase().includes(query))
        );
      }

      if (filter.platform && filter.platform !== 'all') {
        list = list.filter(m => m.platform === filter.platform);
      }

      if (filter.status && filter.status !== 'all') {
        if (filter.status === 'ready') {
          list = list.filter(m => m.status === 'completed');
        } else if (filter.status === 'processing') {
          list = list.filter(m =>
            ['uploading', 'processing', 'transcribing', 'analyzing', 'generating_document'].includes(m.status)
          );
        } else if (filter.status === 'failed') {
          list = list.filter(m => m.status === 'failed');
        }
      }

      if (filter.confidential && filter.confidential !== 'all') {
        if (filter.confidential === 'confidential_only') {
          list = list.filter(m => m.confidential);
        } else if (filter.confidential === 'standard') {
          list = list.filter(m => !m.confidential);
        }
      }
    }

    return list.sort((a, b) => new Date(b.date || b.created_at).getTime() - new Date(a.date || a.created_at).getTime());
  }

  async get(id: string): Promise<Meeting | null> {
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(id)}`);
      if (res.ok) {
        const meeting: Meeting = await res.json();
        // If it was in local pending, update or clear
        if (meeting.status === 'completed') {
          this.localPending.delete(id);
        }
        return meeting;
      }
    } catch {}

    return this.localPending.get(id) || null;
  }

  async create(meetingData: Partial<Meeting>): Promise<Meeting> {
    const meeting: Meeting = {
      id: meetingData.id || `meet-${Date.now().toString(36)}`,
      session_id: meetingData.session_id,
      external_meeting_id: meetingData.external_meeting_id,
      title: meetingData.title || 'Untitled Meeting',
      date: meetingData.date || new Date().toISOString().split('T')[0],
      platform: meetingData.platform || 'uploaded_audio',
      participants: meetingData.participants || [],
      summary: meetingData.summary || '',
      transcript: meetingData.transcript || '',
      transcript_segments: meetingData.transcript_segments,
      decisions: meetingData.decisions || [],
      recommendations: meetingData.recommendations || [],
      confidential: Boolean(meetingData.confidential),
      status: meetingData.status || 'processing',
      created_at: meetingData.created_at || new Date().toISOString(),
      source: meetingData.source,
      capture_mode: meetingData.capture_mode,
      is_pending: true
    };

    this.localPending.set(meeting.id, meeting);
    return meeting;
  }

  async update(id: string, updates: Partial<Meeting>): Promise<Meeting> {
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {}

    const existing = this.localPending.get(id);
    if (existing) {
      const updated = { ...existing, ...updates };
      this.localPending.set(id, updated);
      return updated;
    }

    return { id, ...updates } as Meeting;
  }

  async delete(id: string): Promise<boolean> {
    this.localPending.delete(id);
    try {
      const res = await fetch(`/api/meetings/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.ok;
    } catch {
      return true;
    }
  }

  resetToDefaults() {
    this.localPending.clear();
  }
}

const isDemoMode = typeof import.meta !== 'undefined' && import.meta.env?.VITE_DATA_MODE === 'demo';

export const meetingRepository: MeetingRepository = isDemoMode
  ? new LocalMeetingRepository()
  : new HttpMeetingRepository();
