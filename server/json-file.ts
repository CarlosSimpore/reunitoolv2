import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Tiny synchronous JSON persistence (MVP scale: tens of records). Atomic via rename. */
export class JsonFile<T> {
  constructor(private readonly filePath: string, private readonly fallback: T) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
  }

  read(): T {
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as T;
    } catch {
      return structuredClone(this.fallback);
    }
  }

  write(value: T): void {
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function randomId(prefix: string, bytes = 6): string {
  return `${prefix}${Date.now().toString(36)}_${crypto.randomBytes(bytes).toString('hex')}`;
}
