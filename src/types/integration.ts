export interface IntegrationHealth {
  server: 'ok' | 'error';
  database: 'ok' | 'fallback' | 'error';
  n8n_configured: boolean;
  callback_secret_configured: boolean;
}

export type HealthFetchState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: IntegrationHealth };

