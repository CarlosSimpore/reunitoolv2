import fs from 'node:fs';
import type { ServerConfig } from './config';

export type IntegrationErrorCode =
  | 'N8N_NOT_CONFIGURED'
  | 'N8N_UNAVAILABLE'
  | 'N8N_TIMEOUT'
  | 'N8N_REJECTED';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

export interface ForwardFile {
  path: string;
  mimeType: string;
  filename: string;
}

/**
 * Forwards meeting payload to n8n intake webhook as multipart/form-data.
 * Adheres to REUNItool v2.5 specifications (§5.1):
 * - media_file (binary)
 * - audio_file (backward compatibility alias for audio)
 * - photo_note_0, photo_note_1... (photo notes attachments)
 * - Authorization: Bearer <N8N_WEBHOOK_SECRET>
 */
export async function forwardToN8n(
  config: ServerConfig,
  fields: Record<string, string | undefined>,
  mediaFile?: ForwardFile,
  photoFiles: ForwardFile[] = [],
  templateFile?: ForwardFile
): Promise<{ status: number }> {
  if (!config.n8nWebhookUrl) {
    throw new HttpError(503, 'N8N_NOT_CONFIGURED', 'The n8n webhook is not configured on the server (N8N_MEETING_WEBHOOK_URL).');
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, value);
  }

  if (mediaFile) {
    const blob = await fs.openAsBlob(mediaFile.path, { type: mediaFile.mimeType });
    form.append('media_file', blob, mediaFile.filename);
    form.append('file', blob, mediaFile.filename);
    if (!mediaFile.mimeType.startsWith('video/')) {
      form.append('audio_file', blob, mediaFile.filename);
    }
  }

  for (let i = 0; i < photoFiles.length; i++) {
    const photo = photoFiles[i];
    const photoBlob = await fs.openAsBlob(photo.path, { type: photo.mimeType });
    form.append(`photo_note_${i}`, photoBlob, photo.filename);
  }

  if (templateFile) {
    const blob = await fs.openAsBlob(templateFile.path, {type: templateFile.mimeType});
    form.append('template_file', blob, templateFile.filename);
  }

  const headers: Record<string, string> = {};
  if (config.n8nWebhookSecret) {
    headers.Authorization = `Bearer ${config.n8nWebhookSecret}`;
  }

  let response: Response;
  try {
    response = await fetch(config.n8nWebhookUrl, {
      method: 'POST',
      headers,
      body: form,
      signal: AbortSignal.timeout(config.n8nTimeoutMs)
    });
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new HttpError(504, 'N8N_TIMEOUT', 'n8n did not answer in time.');
    }
    throw new HttpError(502, 'N8N_UNAVAILABLE', 'n8n is unreachable.');
  }

  // Drain response body so connection can be reused
  await response.arrayBuffer().catch(() => undefined);

  if (!response.ok) {
    throw new HttpError(502, 'N8N_REJECTED', `n8n rejected the meeting (HTTP ${response.status}).`, {
      upstream_status: response.status
    });
  }
  return { status: response.status };
}
