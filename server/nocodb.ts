import type { ServerConfig } from './config';
import { HttpError } from './n8n';
import type { NocoDbRawRecord } from '../shared/nocodb-mapping';

const NOCODB_TIMEOUT_MS = 15_000;

async function nocoFetch(config: ServerConfig, url: string): Promise<Response> {
  try {
    return await fetch(url, {
      headers: { 'xc-token': config.nocodbApiToken!, accept: 'application/json' },
      signal: AbortSignal.timeout(NOCODB_TIMEOUT_MS)
    });
  } catch {
    throw new HttpError(502, 'NOCODB_UNAVAILABLE', 'NocoDB is unreachable.');
  }
}

async function readJson(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    throw new HttpError(502, 'NOCODB_BAD_RESPONSE', 'NocoDB returned a malformed response.');
  }
}

export function isNocoDbConfigured(config: ServerConfig): boolean {
  return Boolean(config.nocodbApiUrl && config.nocodbApiToken);
}

export async function listNocoDbRecords(
  config: ServerConfig,
  { limit, offset }: { limit: number; offset: number }
): Promise<{ records: NocoDbRawRecord[]; pageInfo: Record<string, unknown> }> {
  const url = new URL(config.nocodbApiUrl!);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('offset', String(offset));
  if (config.nocodbSort) url.searchParams.set('sort', config.nocodbSort);

  const response = await nocoFetch(config, url.toString());
  if (!response.ok) {
    throw new HttpError(502, 'NOCODB_UNAVAILABLE', `NocoDB answered HTTP ${response.status}.`, { upstream_status: response.status });
  }
  const data = await readJson(response);
  if (!data || !Array.isArray(data.list)) {
    throw new HttpError(502, 'NOCODB_BAD_RESPONSE', 'NocoDB response has no "list" array.');
  }
  return { records: data.list, pageInfo: data.pageInfo || {} };
}

/** Finds a record by NocoDB numeric Id, or by `session_id` (= Reunitool meeting_id written by n8n). */
export async function findNocoDbRecord(config: ServerConfig, id: string): Promise<NocoDbRawRecord | null> {
  if (/^\d+$/.test(id)) {
    const response = await nocoFetch(config, `${config.nocodbApiUrl}/${id}`);
    if (response.ok) {
      const record = await readJson(response);
      if (record && typeof record === 'object' && Object.keys(record).length) return record;
    } else if (response.status !== 404) {
      throw new HttpError(502, 'NOCODB_UNAVAILABLE', `NocoDB answered HTTP ${response.status}.`, { upstream_status: response.status });
    }
  }

  const url = new URL(config.nocodbApiUrl!);
  url.searchParams.set('where', `(session_id,eq,${id})`);
  url.searchParams.set('limit', '1');
  const response = await nocoFetch(config, url.toString());
  if (!response.ok) {
    throw new HttpError(502, 'NOCODB_UNAVAILABLE', `NocoDB answered HTTP ${response.status}.`, { upstream_status: response.status });
  }
  const data = await readJson(response);
  if (!data || !Array.isArray(data.list)) {
    throw new HttpError(502, 'NOCODB_BAD_RESPONSE', 'NocoDB response has no "list" array.');
  }
  return data.list[0] || null;
}
