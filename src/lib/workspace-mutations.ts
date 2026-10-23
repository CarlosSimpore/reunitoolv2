/** Resolve only after the server has accepted a workspace change. */
export async function mutateWorkspaceJson<T = Record<string, unknown>>(
  url: string,
  body: Record<string, unknown>,
  request: typeof fetch = fetch
): Promise<T | null> {
  const response = await request(url, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success === false) {
    throw new Error(typeof payload?.error === 'string' ? payload.error : `La modification n’a pas été enregistrée (HTTP ${response.status}).`);
  }
  return payload as T | null;
}
