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

/** Finds a record by NocoDB numeric Id, External_Meeting_Id, or session_id. */
export async function findNocoDbRecord(config: ServerConfig, id: string): Promise<NocoDbRawRecord | null> {
  // 1. Numeric ID lookup
  if (/^\d+$/.test(id)) {
    const response = await nocoFetch(config, `${config.nocodbApiUrl}/${id}`);
    if (response.ok) {
      const record = await readJson(response);
      if (record && typeof record === 'object' && Object.keys(record).length) return record;
    } else if (response.status !== 404) {
      throw new HttpError(502, 'NOCODB_UNAVAILABLE', `NocoDB answered HTTP ${response.status}.`, { upstream_status: response.status });
    }
  }

  // 2. Correlation lookup via External_Meeting_Id / external_meeting_id
  const urlExt = new URL(config.nocodbApiUrl!);
  urlExt.searchParams.set('where', `(External_Meeting_Id,eq,${id})~or(external_meeting_id,eq,${id})`);
  urlExt.searchParams.set('limit', '1');
  const resExt = await nocoFetch(config, urlExt.toString());
  if (resExt.ok) {
    const dataExt = await readJson(resExt);
    if (dataExt && Array.isArray(dataExt.list) && dataExt.list.length > 0) {
      return dataExt.list[0];
    }
  }

  // 3. Document session_id lookup
  const urlSession = new URL(config.nocodbApiUrl!);
  urlSession.searchParams.set('where', `(session_id,eq,${id})`);
  urlSession.searchParams.set('limit', '1');
  const resSession = await nocoFetch(config, urlSession.toString());
  if (resSession.ok) {
    const dataSession = await readJson(resSession);
    if (dataSession && Array.isArray(dataSession.list) && dataSession.list.length > 0) {
      return dataSession.list[0];
    }
  }

  return null;
}
