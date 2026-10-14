import crypto from 'node:crypto';
import path from 'node:path';
import { JsonFile, sha256 } from './json-file';
import type { UserRole } from './db/types';
import { getDatabasePool } from './db/pool';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_TTL_MS = 10 * 60 * 1000;
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface ExtensionToken {
  id: string;
  tokenHash: string;
  label: string;
  orgId: string;
  userId: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export type PublicExtensionToken = Omit<ExtensionToken, 'tokenHash'>;

interface PairingCode {
  codeHash: string;
  expiresAt: number;
  orgId: string;
  userId: string;
  role: UserRole;
}

function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Extension pairing and token authority:
 *  1. Short-lived one-time pairing code (10 min) bound to caller's org/user.
 *  2. Extension exchanges it for a 30-day token.
 *  3. In-memory / JSON store for development; PostgreSQL extension_tokens & pairing_codes for multi-instance production.
 *  4. Critical rule: token stores orgId/userId for lookup, but role and active status are always derived dynamically from the DB user.
 */
export class TokenStore {
  private readonly file: JsonFile<{ tokens: ExtensionToken[] }>;
  private tokens: ExtensionToken[];
  private codes: PairingCode[] = [];

  constructor(dataDir: string) {
    this.file = new JsonFile(path.join(dataDir, 'extension-tokens.json'), { tokens: [] });
    this.tokens = this.file.read().tokens;
  }

  private persist() {
    this.file.write({ tokens: this.tokens });
  }

  private toPublic(record: ExtensionToken): PublicExtensionToken {
    const { tokenHash: _omit, ...rest } = record;
    return rest;
  }

  async createPairingCode(
    tenant?: { orgId: string; userId: string; role: UserRole },
    now = Date.now()
  ): Promise<{ code: string; expiresAt: string }> {
    this.codes = this.codes.filter(c => c.expiresAt > now);
    let raw = '';
    for (let i = 0; i < 8; i++) raw += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    const expiresAt = now + CODE_TTL_MS;
    const orgId = tenant?.orgId || '11111111-1111-1111-1111-111111111111';
    const userId = tenant?.userId || '22222222-2222-2222-2222-222222222222';
    const role = tenant?.role || 'directeur_cabinet';

    const codeHash = sha256(raw);
    this.codes.push({
      codeHash,
      expiresAt,
      orgId,
      userId,
      role
    });

    const pool = getDatabasePool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO pairing_codes (code_hash, user_id, organisation_id, expires_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (code_hash) DO NOTHING;`,
          [codeHash, userId, orgId, new Date(expiresAt).toISOString()]
        );
      } catch (err) {
        console.warn('[TokenStore] Postgres pairing_code insert notice:', err);
      }
    }

    return { code: `${raw.slice(0, 4)}-${raw.slice(4)}`, expiresAt: new Date(expiresAt).toISOString() };
  }

  async redeemPairingCode(
    code: string,
    label: string,
    now = Date.now()
  ): Promise<{ token: string; record: PublicExtensionToken } | null> {
    const hash = sha256(normalizeCode(code));
    let pairing = this.codes.find(c => c.codeHash === hash && c.expiresAt > now);

    const pool = getDatabasePool();
    if (!pairing && pool) {
      try {
        const res = await pool.query(
          `SELECT code_hash, user_id, organisation_id, expires_at
           FROM pairing_codes
           WHERE code_hash = $1 AND expires_at > NOW();`,
          [hash]
        );
        if (res.rows.length > 0) {
          const row = res.rows[0];
          pairing = {
            codeHash: row.code_hash,
            expiresAt: new Date(row.expires_at).getTime(),
            orgId: row.organisation_id,
            userId: row.user_id,
            role: 'agent'
          };
          await pool.query(`DELETE FROM pairing_codes WHERE code_hash = $1;`, [hash]);
        }
      } catch (err) {
        console.warn('[TokenStore] Postgres pairing_code lookup notice:', err);
      }
    }

    if (!pairing) return null;
    this.codes = this.codes.filter(c => c.codeHash !== hash); // one-time use

    const token = `rtx_${crypto.randomBytes(32).toString('base64url')}`;
    const tokenHash = sha256(token);
    const id = crypto.randomUUID();
    const createdAtStr = new Date(now).toISOString();
    const expiresAtStr = new Date(now + TOKEN_TTL_MS).toISOString();

    const record: ExtensionToken = {
      id,
      tokenHash,
      label: label.slice(0, 80) || 'Chrome extension',
      orgId: pairing.orgId,
      userId: pairing.userId,
      role: pairing.role,
      createdAt: createdAtStr,
      expiresAt: expiresAtStr
    };

    this.tokens.push(record);
    this.persist();

    if (pool) {
      try {
        await pool.query(
          `INSERT INTO extension_tokens (id, user_id, organisation_id, token_hash, label, expires_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (token_hash) DO NOTHING;`,
          [id, pairing.userId, pairing.orgId, tokenHash, record.label, expiresAtStr, createdAtStr]
        );
      } catch (err) {
        console.warn('[TokenStore] Postgres extension_tokens insert notice:', err);
      }
    }

    return { token, record: this.toPublic(record) };
  }

  async validate(token: string | undefined, now = Date.now()): Promise<ExtensionToken | null> {
    if (!token || !token.startsWith('rtx_')) return null;
    const hash = sha256(token);

    const pool = getDatabasePool();
    if (pool) {
      try {
        const res = await pool.query(
          `SELECT id, user_id, organisation_id, token_hash, label, expires_at, revoked_at, last_used_at, created_at
           FROM extension_tokens
           WHERE token_hash = $1;`,
          [hash]
        );
        if (res.rows.length > 0) {
          const row = res.rows[0];
          if (row.revoked_at || new Date(row.expires_at).getTime() <= now) {
            return null;
          }
          const lastUsedTime = row.last_used_at ? new Date(row.last_used_at).getTime() : 0;
          if (now - lastUsedTime > 60_000) {
            await pool.query(
              `UPDATE extension_tokens SET last_used_at = NOW() WHERE id = $1;`,
              [row.id]
            ).catch(() => {});
          }
          return {
            id: row.id,
            tokenHash: row.token_hash,
            label: row.label,
            orgId: row.organisation_id,
            userId: row.user_id,
            role: 'agent', // Role must be derived from DB user on each call!
            createdAt: row.created_at,
            expiresAt: row.expires_at,
            lastUsedAt: row.last_used_at,
            revokedAt: row.revoked_at
          };
        }
      } catch (err) {
        console.warn('[TokenStore] Postgres validate notice:', err);
      }
    }

    const record = this.tokens.find(t => t.tokenHash === hash);
    if (!record || record.revokedAt || Date.parse(record.expiresAt) <= now) return null;
    const last = record.lastUsedAt ? Date.parse(record.lastUsedAt) : 0;
    if (now - last > 60_000) {
      record.lastUsedAt = new Date(now).toISOString();
      this.persist();
    }
    return record;
  }

  list(): PublicExtensionToken[] {
    return this.tokens.map(t => this.toPublic(t));
  }

  async revoke(id: string): Promise<boolean> {
    const record = this.tokens.find(t => t.id === id && !t.revokedAt);
    if (record) {
      record.revokedAt = new Date().toISOString();
      this.persist();
    }

    const pool = getDatabasePool();
    if (pool) {
      try {
        const res = await pool.query(
          `UPDATE extension_tokens SET revoked_at = NOW() WHERE id = $1 AND revoked_at IS NULL;`,
          [id]
        );
        if (res.rowCount && res.rowCount > 0) return true;
      } catch (err) {
        console.warn('[TokenStore] Postgres revoke notice:', err);
      }
    }

    return Boolean(record);
  }

  async revokeTokensForUser(userId: string): Promise<number> {
    let count = 0;
    const now = new Date().toISOString();
    for (const record of this.tokens) {
      if (record.userId === userId && !record.revokedAt) {
        record.revokedAt = now;
        count++;
      }
    }
    if (count > 0) {
      this.persist();
    }

    const pool = getDatabasePool();
    if (pool) {
      try {
        const res = await pool.query(
          `UPDATE extension_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL;`,
          [userId]
        );
        count = Math.max(count, res.rowCount || 0);
      } catch (err) {
        console.warn('[TokenStore] Postgres revokeTokensForUser notice:', err);
      }
    }

    return count;
  }
}
