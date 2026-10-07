import fs from 'node:fs';
import type { ServerConfig } from './config';

export type IntegrationErrorCode =
  | 'N8N_NOT_CONFIGURED'
  | 'N8N_UNAVAILABLE'
  | 'N8N_TIMEOUT'
  | 'N8N_REJECTED'
  | 'NOCODB_UNAVAILABLE'
  | 'NOCODB_BAD_RESPONSE';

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
 * Forwards a meeting to the n8n webhook as a real multipart/form-data request.
 * The binary is streamed from disk (fs.openAsBlob) - never loaded fully in RAM, never base64.
 * The webhook secret is added here, server-side only.
 */
export async function forwardToN8n(
  config: ServerConfig,
  fields: Record<string, string | undefined>,
  file?: ForwardFile
): Promise<{ status: number }> {
  if (!config.n8nWebhookUrl) {
    throw new HttpError(503, 'N8N_NOT_CONFIGURED', 'The n8n webhook is not configured on the server (N8N_MEETING_WEBHOOK_URL).');
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, value);
  }
  if (file) {
    const blob = await fs.openAsBlob(file.path, { type: file.mimeType });
    form.append('file', blob, file.filename);
  }

  const headers: Record<string, string> = {};
  if (config.n8nWebhookSecret) headers.Authorization = `Bearer ${config.n8nWebhookSecret}`;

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

  // Drain the body so the connection can be reused; content is not trusted/used.
  await response.arrayBuffer().catch(() => undefined);

  if (!response.ok) {
    throw new HttpError(502, 'N8N_REJECTED', `n8n rejected the meeting (HTTP ${response.status}).`, {
      upstream_status: response.status
    });
  }
  return { status: response.status };
}
