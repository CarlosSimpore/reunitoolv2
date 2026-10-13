import crypto from 'node:crypto';
import path from 'node:path';
import { JsonFile, sha256 } from './json-file';
import type { UserRole } from './db/types';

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
 * Extension pairing:
 *  1. the web app asks for a short-lived one-time pairing code (10 min), bound to caller's org/user;
 *  2. the extension exchanges it for a random token (30 days, revocable);
 *  3. only the SHA-256 of the token is stored server-side.
 * The token derives tenant context directly, preventing header spoofing.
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

  createPairingCode(
    tenant?: { orgId: string; userId: string; role: UserRole },
    now = Date.now()
  ): { code: string; expiresAt: string } {
    this.codes = this.codes.filter(c => c.expiresAt > now);
    let raw = '';
    for (let i = 0; i < 8; i++) raw += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    const expiresAt = now + CODE_TTL_MS;
    const orgId = tenant?.orgId || '11111111-1111-1111-1111-111111111111';
    const userId = tenant?.userId || '22222222-2222-2222-2222-222222222222';
    const role = tenant?.role || 'directeur_cabinet';

    this.codes.push({
      codeHash: sha256(raw),
      expiresAt,
      orgId,
      userId,
      role
    });
    return { code: `${raw.slice(0, 4)}-${raw.slice(4)}`, expiresAt: new Date(expiresAt).toISOString() };
  }

  redeemPairingCode(code: string, label: string, now = Date.now()): { token: string; record: PublicExtensionToken } | null {
    const hash = sha256(normalizeCode(code));
    const index = this.codes.findIndex(c => c.codeHash === hash && c.expiresAt > now);
    if (index === -1) return null;
    const pairing = this.codes[index];
    this.codes.splice(index, 1); // one-time use

    const token = `rtx_${crypto.randomBytes(32).toString('base64url')}`;
    const record: ExtensionToken = {
      id: crypto.randomBytes(4).toString('hex'),
      tokenHash: sha256(token),
      label: label.slice(0, 80) || 'Chrome extension',
      orgId: pairing.orgId,
      userId: pairing.userId,
      role: pairing.role,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + TOKEN_TTL_MS).toISOString()
    };
    this.tokens.push(record);
    this.persist();
    return { token, record: this.toPublic(record) };
  }

  validate(token: string | undefined, now = Date.now()): ExtensionToken | null {
    if (!token || !token.startsWith('rtx_')) return null;
    const hash = sha256(token);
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

  revoke(id: string): boolean {
    const record = this.tokens.find(t => t.id === id && !t.revokedAt);
    if (!record) return false;
    record.revokedAt = new Date().toISOString();
    this.persist();
    return true;
  }

  revokeTokensForUser(userId: string): number {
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
    return count;
  }
}
