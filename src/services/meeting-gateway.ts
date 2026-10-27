import { Meeting, MeetingPlatform, ProcessingJob, MeetingStatus, CaptureMode } from '../types/meeting';
import { meetingRepository } from './meeting-repository';

export interface RecordingPayload {
  source: 'reunitool' | 'chrome_extension' | 'web_upload';
  platform: MeetingPlatform;
  capture_mode?: CaptureMode;
  meeting_id?: string;
  title: string;
  document_template_id?: string;
  organizer_email?: string;
  started_at?: string;
  ended_at?: string;
  participants?: string[];
  confidential?: boolean;
  audioFile?: File | Blob;
}

export interface TranscriptPayload {
  source: 'reunitool' | 'chrome_extension' | 'manual_import';
  platform: MeetingPlatform;
  meeting_id?: string;
  title: string;
  document_template_id?: string;
  transcription: string;
  participants?: string[];
  confidential?: boolean;
}

export interface MeetingProcessingGateway {
  processRecording(
    payload: RecordingPayload,
    onProgress?: (step: string, percent: number) => void
  ): Promise<{ jobId: string; meeting: Meeting }>;
  processTranscript(payload: TranscriptPayload): Promise<{ jobId: string; meeting: Meeting }>;
  getJobStatus(jobId: string): Promise<ProcessingJob>;
}

export class RealMeetingProcessingGateway implements MeetingProcessingGateway {
  private activeJobs: Map<string, ProcessingJob> = new Map();

  async processRecording(
    payload: RecordingPayload,
    onProgress?: (step: string, percent: number) => void
  ): Promise<{ jobId: string; meeting: Meeting }> {
    const meetingId = payload.meeting_id || `meet-${Date.now().toString(36)}`;
    const jobId = `job-${Date.now().toString(36)}`;
    const captureMode: CaptureMode = payload.capture_mode || (payload.audioFile?.type.startsWith('video/') ? 'video' : 'audio');

    // Notify upload start
    if (onProgress) onProgress('Uploading', 5);

    return new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append('event', 'meeting.recording.ready');
      formData.append('source', payload.source);
      formData.append('platform', payload.platform);
      formData.append('title', payload.title || 'Untitled Meeting');
      if (payload.document_template_id) formData.append('document_template_id', payload.document_template_id);
      formData.append('meeting_id', meetingId);
      formData.append('capture_mode', captureMode);
      formData.append('confidential', String(Boolean(payload.confidential)));

      if (payload.started_at) formData.append('started_at', payload.started_at);
      if (payload.ended_at) formData.append('ended_at', payload.ended_at);
      if (payload.participants?.length) {
        formData.append('participants', JSON.stringify(payload.participants));
      }

      if (payload.audioFile) {
        const ext = captureMode === 'video' ? 'webm' : 'webm';
        const filename = payload.audioFile instanceof File ? payload.audioFile.name : `recording.${ext}`;
        formData.append('file', payload.audioFile, filename);
      }

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/meetings/process');

      xhr.upload.onprogress = event => {
        if (event.lengthComputable && onProgress) {
          const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
          onProgress('Uploading', percent);
        }
      };

      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (onProgress) onProgress('Processing', 100);

          let resData: any = {};
          try {
            resData = JSON.parse(xhr.responseText);
          } catch {
            // response was not json
          }

          const actualJobId = resData.job_id || jobId;
          const actualMeetingId = resData.meeting_id || meetingId;

          const job: ProcessingJob = {
            job_id: actualJobId,
            meeting_id: actualMeetingId,
            status: 'processing',
            progress_percent: 100,
            current_step: 'Processing',
            created_at: new Date().toISOString()
          };
          this.activeJobs.set(actualJobId, job);

          const meeting: Meeting = {
            id: actualMeetingId,
            session_id: actualMeetingId,
            external_meeting_id: actualMeetingId,
            title: payload.title || 'Untitled Meeting',
            date: new Date().toISOString().split('T')[0],
            platform: payload.platform,
            participants: payload.participants || [],
            summary: '',
            transcript: '',
            decisions: [],
            recommendations: [],
            confidential: Boolean(payload.confidential),
            status: 'processing',
            created_at: new Date().toISOString(),
            source: payload.source === 'chrome_extension'
              ? (captureMode === 'video' ? 'video_recording' : 'audio_recording')
              : (captureMode === 'video' ? 'imported_video' : 'imported_audio'),
            capture_mode: captureMode,
            is_pending: true
          };

          await meetingRepository.create(meeting);
          resolve({ jobId: actualJobId, meeting });
        } else {
          let errorMsg = `Upload failed (HTTP ${xhr.status})`;
          try {
            const errData = JSON.parse(xhr.responseText);
            if (errData.error) errorMsg = errData.error;
          } catch {}
          reject(new Error(errorMsg));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error: Unable to connect to backend proxy'));
      };

      xhr.send(formData);
    });
  }

  async processTranscript(payload: TranscriptPayload): Promise<{ jobId: string; meeting: Meeting }> {
    const meetingId = payload.meeting_id || `meet-txt-${Date.now().toString(36)}`;
    const jobId = `job-txt-${Date.now().toString(36)}`;

    const response = await fetch('/api/meetings/process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'meeting.transcript.ready',
        source: payload.source,
        platform: payload.platform,
        title: payload.title,
        document_template_id: payload.document_template_id,
        transcription: payload.transcription,
        meeting_id: meetingId,
        confidential: payload.confidential
      })
    });

    if (!response.ok) {
      let errText = `Processing failed (HTTP ${response.status})`;
      try {
        const errJson = await response.json();
        if (errJson.error) errText = errJson.error;
      } catch {}
      throw new Error(errText);
    }

    const resData = await response.json();
    const actualMeetingId = resData.meeting_id || meetingId;
    const actualJobId = resData.job_id || jobId;

    const job: ProcessingJob = {
      job_id: actualJobId,
      meeting_id: actualMeetingId,
      status: 'processing',
      progress_percent: 100,
      current_step: 'Processing',
      created_at: new Date().toISOString()
    };
    this.activeJobs.set(actualJobId, job);

    const meeting: Meeting = {
      id: actualMeetingId,
      session_id: actualMeetingId,
      external_meeting_id: actualMeetingId,
      title: payload.title || 'Imported Transcript',
      date: new Date().toISOString().split('T')[0],
      platform: payload.platform,
      participants: payload.participants || [],
      summary: '',
      transcript: payload.transcription,
      decisions: [],
      recommendations: [],
      confidential: Boolean(payload.confidential),
      status: 'processing',
      created_at: new Date().toISOString(),
      source: 'transcript_import',
      is_pending: true
    };

    await meetingRepository.create(meeting);
    return { jobId: actualJobId, meeting };
  }

  async getJobStatus(jobId: string): Promise<ProcessingJob> {
    const job = this.activeJobs.get(jobId);
    if (!job) {
      return {
        job_id: jobId,
        meeting_id: '',
        status: 'completed',
        progress_percent: 100,
        current_step: 'Ready',
        created_at: new Date().toISOString()
      };
    }

    // Attempt to poll backend status
    if (job.meeting_id) {
      try {
        const backendMeeting = await meetingRepository.get(job.meeting_id);
        if (backendMeeting) {
          job.status = backendMeeting.status;
          if (backendMeeting.status === 'completed') {
            job.current_step = 'Ready';
            job.progress_percent = 100;
          }
        }
      } catch {
        // keep current status
      }
    }

    return job;
  }
}

export const meetingGateway = new RealMeetingProcessingGateway();
