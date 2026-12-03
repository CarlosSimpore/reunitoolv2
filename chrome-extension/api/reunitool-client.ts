/**
 * Reunitool Extension API Client
 * Communicates strictly with Reunitool Backend Proxy.
 * NEVER stores or exposes n8n secrets or NocoDB tokens.
 * Supports real upload progress tracking via XMLHttpRequest.
 */

import { isTrustedApiUrl, DEFAULT_TRUSTED_API_URL } from '../security';

export interface ExtensionUploadParams {
  title: string;
  platform: string;
  captureMode?: 'audio';
  mimeType?: string;
  meetingUrl: string;
  audioBlob: Blob;
  startedAt?: string;
  endedAt?: string;
  participants?: string[];
  onProgress?: (percent: number) => void;
}

export class ReunitoolExtensionClient {
  private async getApiBaseUrl(): Promise<string> {
    const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_api_url']);
    const stored = data.reunitool_api_url;
    if (stored && isTrustedApiUrl(stored)) {
      return stored;
    }
    return DEFAULT_TRUSTED_API_URL;
  }

  private async getPairingToken(): Promise<string | null> {
    const data: Record<string, any> = await chrome.storage.sync.get(['reunitool_pairing_token']);
    return (data.reunitool_pairing_token as string) || null;
  }

  async uploadRecording(params: ExtensionUploadParams): Promise<{ meetingId: string; status: string }> {
    const baseUrl = await this.getApiBaseUrl();
    const token = await this.getPairingToken();
    const captureMode = 'audio';
    const filename = `recording_${Date.now()}.webm`;

    const formData = new FormData();
    formData.append('event', 'meeting.recording.ready');
    formData.append('source', 'chrome_extension');
    formData.append('platform', params.platform || 'google_meet');
    formData.append('title', params.title || 'Enregistrement Réunion');
    formData.append('meeting_url', params.meetingUrl || '');
    formData.append('capture_mode', captureMode);
    formData.append('mime_type', params.mimeType || params.audioBlob.type);
    formData.append('file', params.audioBlob, filename);

    if (params.startedAt) formData.append('started_at', params.startedAt);
    if (params.endedAt) formData.append('ended_at', params.endedAt);
    if (params.participants?.length) {
      formData.append('participants', JSON.stringify(params.participants));
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${baseUrl}/api/meetings/process`);

      if (token) {
        xhr.setRequestHeader('X-Reunitool-Token', token);
      }

      xhr.upload.onprogress = event => {
        if (event.lengthComputable && params.onProgress) {
          const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
          params.onProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (params.onProgress) params.onProgress(100);
          try {
            const data = JSON.parse(xhr.responseText);
            resolve({
              meetingId: data.meeting_id || 'meet-ready',
              status: data.status || 'processing'
            });
          } catch {
            resolve({ meetingId: 'meet-ready', status: 'processing' });
          }
        } else {
          let errorMsg = `Upload failed (HTTP ${xhr.status})`;
          try {
            const errData = JSON.parse(xhr.responseText);
            if (errData.error) errorMsg = errData.error;
          } catch { }
          reject(new Error(errorMsg));
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error: Unable to connect to Reunitool proxy'));
      };

      xhr.send(formData);
    });
  }

  async pairWithCode(pairingCode: string): Promise<{ success: boolean; token?: string; error?: string }> {
    const baseUrl = await this.getApiBaseUrl();
    try {
      const res = await fetch(`${baseUrl}/api/extension/pair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: pairingCode, label: 'Chrome Extension' })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          await chrome.storage.sync.set({ reunitool_pairing_token: data.token });
          return { success: true, token: data.token };
        }
      }
      const errData = await res.json().catch(() => ({}));
      return { success: false, error: errData.error || `HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, error: err.message || 'Server unreachable' };
    }
  }
}
export const reunitoolClient = new ReunitoolExtensionClient();
