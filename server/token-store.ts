import crypto from 'node:crypto';
import path from 'node:path';
import { JsonFile, sha256 } from './json-file';
import type { TenantContext } from './db/types';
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
}

function normalizeCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Extension pairing and token authority:
 *  1. Short-lived one-time pairing code (10 min) bound to caller's org/user.
 *  2. In production: PostgreSQL is the EXCLUSIVE authority. Failure to query PostgreSQL raises an error (fail closed).
 *  3. In development / test only: local memory / JSON fallback when no PostgreSQL pool is available.
 *  4. Critical rule: Token role and tenant consistency are derived dynamically on each request from the DB user.
 */
export class TokenStore {
  private readonly file?: JsonFile<{ tokens: ExtensionToken[] }>;
  private tokens: ExtensionToken[] = [];
  private codes: PairingCode[] = [];

  constructor(dataDir?: string) {
    // DEV/TEST ONLY local storage fallback
    if (process.env.NODE_ENV !== 'production' && dataDir) {
      try {
        this.file = new JsonFile(path.join(dataDir, 'extension-tokens.json'), { tokens: [] });
        this.tokens = this.file.read().tokens;
      } catch {
        this.tokens = [];
      }
    }
  }

  private persist() {
    // DEV/TEST ONLY
    if (this.file) {
      this.file.write({ tokens: this.tokens });
    }
  }

  private toPublic(record: ExtensionToken): PublicExtensionToken {
    const { tokenHash: _omit, ...rest } = record;
    return rest;
  }

  async createPairingCode(
    tenant: { orgId: string; userId: string; role?: string },
    now = Date.now()
  ): Promise<{ code: string; expiresAt: string }> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for pairing codes');
    }

    let raw = '';
    for (let i = 0; i < 8; i++) raw += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    const expiresAt = now + CODE_TTL_MS;
    const expiresAtDate = new Date(expiresAt).toISOString();
    const codeHash = sha256(raw);

    if (pool) {
      // Clean up expired pairing codes opportunistically
      await pool.query(`DELETE FROM pairing_codes WHERE expires_at <= NOW();`).catch(() => {});

      await pool.query(
        `INSERT INTO pairing_codes (code_hash, user_id, organisation_id, expires_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code_hash) DO NOTHING;`,
        [codeHash, tenant.userId, tenant.orgId, expiresAtDate]
      );
    } else {
      // DEV/TEST ONLY: in-memory store
      this.codes = this.codes.filter(c => c.expiresAt > now);
      this.codes.push({
        codeHash,
        expiresAt,
        orgId: tenant.orgId,
        userId: tenant.userId
      });
    }

    return { code: `${raw.slice(0, 4)}-${raw.slice(4)}`, expiresAt: expiresAtDate };
  }

  async redeemPairingCode(
    code: string,
    label: string,
    now = Date.now()
  ): Promise<{ token: string; record: PublicExtensionToken } | null> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for pairing redemption');
    }

    const hash = sha256(normalizeCode(code));
    let orgId: string | null = null;
    let userId: string | null = null;

    if (pool) {
      // Atomic one-time redemption: DELETE matching active code and RETURN identity
      const deleteRes = await pool.query(
        `DELETE FROM pairing_codes
         WHERE code_hash = $1
           AND expires_at > NOW()
         RETURNING user_id, organisation_id;`,
        [hash]
      );

      if (deleteRes.rowCount === 0 || !deleteRes.rows[0]) {
        return null;
      }

      userId = deleteRes.rows[0].user_id;
      orgId = deleteRes.rows[0].organisation_id;
    } else {
      // DEV/TEST ONLY: in-memory atomic retrieval & removal
      const idx = this.codes.findIndex(c => c.codeHash === hash && c.expiresAt > now);
      if (idx === -1) return null;
      const pairing = this.codes[idx];
      this.codes.splice(idx, 1);
      userId = pairing.userId;
      orgId = pairing.orgId;
    }

    if (!userId || !orgId) return null;

    const token = `rtx_${crypto.randomBytes(32).toString('base64url')}`;
    const tokenHash = sha256(token);
    const id = crypto.randomUUID();
    const createdAtStr = new Date(now).toISOString();
    const expiresAtStr = new Date(now + TOKEN_TTL_MS).toISOString();

    const record: ExtensionToken = {
      id,
      tokenHash,
      label: label.slice(0, 80) || 'Chrome Extension',
      orgId,
      userId,
      createdAt: createdAtStr,
      expiresAt: expiresAtStr
    };

    if (pool) {
      await pool.query(
        `INSERT INTO extension_tokens (id, user_id, organisation_id, token_hash, label, expires_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7);`,
        [id, userId, orgId, tokenHash, record.label, expiresAtStr, createdAtStr]
      );
    } else {
      // DEV/TEST ONLY: in-memory array & JSON persist
      this.tokens.push(record);
      this.persist();
    }

    return { token, record: this.toPublic(record) };
  }

  async validate(token: string | undefined, now = Date.now()): Promise<ExtensionToken | null> {
    if (!token || !token.startsWith('rtx_')) return null;
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for token validation');
    }

    const hash = sha256(token);

    if (pool) {
      const res = await pool.query(
        `SELECT id, user_id, organisation_id, token_hash, label, expires_at, revoked_at, last_used_at, created_at
         FROM extension_tokens
         WHERE token_hash = $1;`,
        [hash]
      );
      if (res.rows.length === 0) return null;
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
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        lastUsedAt: row.last_used_at,
        revokedAt: row.revoked_at
      };
    }

    // DEV/TEST ONLY: in-memory lookup
    const record = this.tokens.find(t => t.tokenHash === hash);
    if (!record || record.revokedAt || Date.parse(record.expiresAt) <= now) return null;
    const last = record.lastUsedAt ? Date.parse(record.lastUsedAt) : 0;
    if (now - last > 60_000) {
      record.lastUsedAt = new Date(now).toISOString();
      this.persist();
    }
    return record;
  }

  async listForUser(context: TenantContext): Promise<PublicExtensionToken[]> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for listForUser');
    }

    if (pool) {
      const res = await pool.query(
        `SELECT id, user_id, organisation_id, label, expires_at, revoked_at, last_used_at, created_at
         FROM extension_tokens
         WHERE user_id = $1 AND organisation_id = $2
         ORDER BY created_at DESC;`,
        [context.userId, context.orgId]
      );
      return res.rows.map(row => ({
        id: row.id,
        label: row.label,
        orgId: row.organisation_id,
        userId: row.user_id,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        lastUsedAt: row.last_used_at,
        revokedAt: row.revoked_at
      }));
    }

    // DEV/TEST ONLY: in-memory filter
    return this.tokens
      .filter(t => t.userId === context.userId && t.orgId === context.orgId)
      .map(t => this.toPublic(t));
  }

  async listForOrg(context: TenantContext): Promise<PublicExtensionToken[]> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for listForOrg');
    }

    if (pool) {
      const res = await pool.query(
        `SELECT id, user_id, organisation_id, label, expires_at, revoked_at, last_used_at, created_at
         FROM extension_tokens
         WHERE organisation_id = $1
         ORDER BY created_at DESC;`,
        [context.orgId]
      );
      return res.rows.map(row => ({
        id: row.id,
        label: row.label,
        orgId: row.organisation_id,
        userId: row.user_id,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        lastUsedAt: row.last_used_at,
        revokedAt: row.revoked_at
      }));
    }

    // DEV/TEST ONLY: in-memory filter
    return this.tokens
      .filter(t => t.orgId === context.orgId)
      .map(t => this.toPublic(t));
  }

  async revokeForUser(context: TenantContext, id: string): Promise<boolean> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for revokeForUser');
    }

    if (pool) {
      const res = await pool.query(
        `UPDATE extension_tokens
         SET revoked_at = NOW()
         WHERE id = $1 AND user_id = $2 AND organisation_id = $3 AND revoked_at IS NULL;`,
        [id, context.userId, context.orgId]
      );
      return Boolean(res.rowCount && res.rowCount > 0);
    }

    // DEV/TEST ONLY
    const record = this.tokens.find(t => t.id === id && t.userId === context.userId && t.orgId === context.orgId && !t.revokedAt);
    if (record) {
      record.revokedAt = new Date().toISOString();
      this.persist();
      return true;
    }
    return false;
  }

  async revokeForOrg(context: TenantContext, id: string): Promise<boolean> {
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (isProd && !pool) {
      throw new Error('[TokenStore] PostgreSQL pool required in production for revokeForOrg');
    }

    if (pool) {
      const res = await pool.query(
        `UPDATE extension_tokens
         SET revoked_at = NOW()
         WHERE id = $1 AND organisation_id = $2 AND revoked_at IS NULL;`,
        [id, context.orgId]
      );
      return Boolean(res.rowCount && res.rowCount > 0);
    }

    // DEV/TEST ONLY
    const record = this.tokens.find(t => t.id === id && t.orgId === context.orgId && !t.revokedAt);
    if (record) {
      record.revokedAt = new Date().toISOString();
      this.persist();
      return true;
    }
    return false;
  }

  async revokeTokensForUser(userId: string): Promise<number> {
    let count = 0;
    const isProd = process.env.NODE_ENV === 'production';
    const pool = getDatabasePool();

    if (pool) {
      const res = await pool.query(
        `UPDATE extension_tokens
         SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL;`,
        [userId]
      );
      count = res.rowCount || 0;
    } else {
      if (isProd) {
        throw new Error('[TokenStore] PostgreSQL pool required in production for revokeTokensForUser');
      }
      // DEV/TEST ONLY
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
    }

    return count;
  }
}
