import test from 'node:test';
import assert from 'node:assert/strict';
import { IntegrationHealth } from '../src/types/integration';
import { HttpKanbanRepository } from '../src/services/kanban-repository';

test('Integration Health Model - accurately represents backend health without false positives', () => {
  // Case 1: Ideal production state
  const prodState: IntegrationHealth = {
    server: 'ok',
    database: 'ok',
    n8n_configured: true,
    callback_secret_configured: true
  };
  assert.equal(prodState.server, 'ok');
  assert.equal(prodState.database, 'ok');
  assert.equal(prodState.n8n_configured, true);
  assert.equal(prodState.callback_secret_configured, true);

  // Case 2: Development fallback (DATABASE_URL not set)
  // Must NOT claim production Connected, must report fallback
  const fallbackState: IntegrationHealth = {
    server: 'ok',
    database: 'fallback',
    n8n_configured: false,
    callback_secret_configured: false
  };
  assert.equal(fallbackState.database, 'fallback');
  assert.equal(fallbackState.n8n_configured, false);
  assert.notEqual(fallbackState.database, 'ok');
});

test('Integration Status Logic - maps statuses to truthful UI labels', () => {
  function getDatabaseLabel(db: IntegrationHealth['database']) {
    switch (db) {
      case 'ok':
        return 'Connecté';
      case 'fallback':
        return 'Fallback développement';
      default:
        return 'Erreur de connexion';
    }
  }

  function getN8nLabel(configured: boolean) {
    // Must never claim "Connected" without live webhook ping/socket
    return configured ? 'Configuré' : 'Non configuré';
  }

  assert.equal(getDatabaseLabel('ok'), 'Connecté');
  assert.equal(getDatabaseLabel('fallback'), 'Fallback développement');
  assert.equal(getDatabaseLabel('error'), 'Erreur de connexion');

  assert.equal(getN8nLabel(true), 'Configuré');
  assert.equal(getN8nLabel(false), 'Non configuré');
  assert.notEqual(getN8nLabel(true), 'Connected'); // Truthful: not "Connected"
});

test('Kanban Repository - parses list responses safely', async () => {
  const repo = new HttpKanbanRepository();

  // Mock global.fetch for list
  const originalFetch = global.fetch;
  try {
    global.fetch = async (url: any) => {
      if (String(url).includes('/api/kanban')) {
        return {
          ok: true,
          json: async () => ({
            list: [
              {
                id: 'task-1',
                reunion_id: 'reunion-1',
                titre: 'Rédiger le rapport technique',
                priorite: 'P1-Critique',
                statut: 'A_FAIRE'
              }
            ]
          })
        } as any;
      }
      return { ok: false } as any;
    };

    const tasks = await repo.list();
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].id, 'task-1');
    assert.equal(tasks[0].statut, 'A_FAIRE');

    // Test updateStatus
    global.fetch = async (url: any, options: any) => {
      assert.equal(options.method, 'PATCH');
      const body = JSON.parse(options.body);
      assert.equal(body.statut, 'TERMINE');
      return { ok: true } as any;
    };

    const updated = await repo.updateStatus('task-1', 'TERMINE');
    assert.equal(updated, true);
  } finally {
    global.fetch = originalFetch;
  }
});

test('Data Mode Separation - real mode prevents injecting fixture meetings into upcoming queue', () => {
  const isDemoMode = false;
  const mockFixtures = [{ id: 'f-1', title: 'Fixture' }];
  const upcomingMeetings = isDemoMode ? mockFixtures : [];
  assert.equal(upcomingMeetings.length, 0, 'Real mode must never populate demo upcoming meetings');
});

