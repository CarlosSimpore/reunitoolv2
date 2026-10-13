import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { ServerConfig } from '../config';

export interface StoredFile {
  key: string;
  url: string;
  storageUrl: string;
  size: number;
  mimeType: string;
  originalName?: string;
}

export interface StorageSaveInput {
  buffer?: Buffer;
  content?: Buffer;
  filePath?: string;
  filename: string;
  mimeType?: string;
  prefix?: string;
  directory?: string;
}

export interface StorageProvider {
  readonly driver: 'local' | 's3';
  save(input: StorageSaveInput): Promise<StoredFile>;
  delete(key: string): Promise<void>;
  getUrl(key: string): string;
  exists(keyOrUrl: string): Promise<boolean>;
  getStream(keyOrUrl: string): Promise<NodeJS.ReadableStream | null>;
}

/**
 * Local filesystem storage provider (development and fallback)
 */
export class LocalStorageProvider implements StorageProvider {
  readonly driver = 'local' as const;
  private readonly baseDir: string;
  private readonly publicPrefix: string;

  constructor(baseDir?: string, publicPrefix = '/uploads') {
    this.baseDir = path.resolve(baseDir || path.join(process.cwd(), 'data/uploads'));
    this.publicPrefix = publicPrefix;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  async save(input: StorageSaveInput): Promise<StoredFile> {
    const ext = path.extname(input.filename) || '';
    const safeBase = path.basename(input.filename, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const dir = input.directory || input.prefix || '';
    const prefix = dir ? `${dir.replace(/[^a-zA-Z0-9_-]/g, '_')}_` : '';
    const key = `${prefix}${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeBase}${ext}`;
    const targetPath = path.join(this.baseDir, key);

    const buf = input.content || input.buffer;
    let size = 0;
    if (buf) {
      await fs.promises.writeFile(targetPath, buf);
      size = buf.length;
    } else if (input.filePath) {
      await fs.promises.copyFile(input.filePath, targetPath);
      const stat = await fs.promises.stat(targetPath);
      size = stat.size;
    } else {
      throw new Error('StorageSaveInput must provide either content, buffer or filePath');
    }

    const mime = input.mimeType || 'application/octet-stream';
    const publicUrl = `${this.publicPrefix}/${key}`;

    return {
      key,
      url: publicUrl,
      storageUrl: publicUrl,
      size,
      mimeType: mime,
      originalName: input.filename
    };
  }

  async delete(keyOrUrl: string): Promise<void> {
    const baseKey = path.basename(keyOrUrl.replace(/^\/+/, ''));
    const targetPath = path.join(this.baseDir, baseKey);
    try {
      await fs.promises.unlink(targetPath);
    } catch (err: any) {
      if (err?.code !== 'ENOENT') throw err;
    }
  }

  getUrl(key: string): string {
    return `${this.publicPrefix}/${path.basename(key)}`;
  }

  async exists(keyOrUrl: string): Promise<boolean> {
    const baseKey = path.basename(keyOrUrl.replace(/^\/+/, ''));
    const targetPath = path.join(this.baseDir, baseKey);
    try {
      await fs.promises.access(targetPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async getStream(keyOrUrl: string): Promise<NodeJS.ReadableStream | null> {
    const baseKey = path.basename(keyOrUrl.replace(/^\/+/, ''));
    const targetPath = path.join(this.baseDir, baseKey);
    if (!fs.existsSync(targetPath)) return null;
    return fs.createReadStream(targetPath);
  }
}

/**
 * S3 / MinIO compatible object storage provider for production workloads
 */
export class ObjectStorageProvider implements StorageProvider {
  readonly driver = 's3' as const;
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly region: string;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly forcePathStyle: boolean;

  constructor(opts: {
    endpoint?: string;
    bucket: string;
    region?: string;
    accessKey: string;
    secretKey: string;
    forcePathStyle?: boolean;
  }) {
    this.endpoint = opts.endpoint || 'https://s3.amazonaws.com';
    this.bucket = opts.bucket;
    this.region = opts.region || 'eu-west-3';
    this.accessKey = opts.accessKey;
    this.secretKey = opts.secretKey;
    this.forcePathStyle = opts.forcePathStyle ?? true;
  }

  async save(input: StorageSaveInput): Promise<StoredFile> {
    const ext = path.extname(input.filename) || '';
    const safeBase = path.basename(input.filename, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const dir = input.directory || input.prefix || '';
    const prefix = dir ? `${dir.replace(/[^a-zA-Z0-9_-]/g, '_')}/` : '';
    const key = `${prefix}${Date.now()}_${crypto.randomBytes(6).toString('hex')}_${safeBase}${ext}`;

    const contentBuffer = input.content || input.buffer || (input.filePath ? await fs.promises.readFile(input.filePath) : Buffer.alloc(0));
    const size = contentBuffer.length;
    const mime = input.mimeType || 'application/octet-stream';

    const baseUrl = this.endpoint.replace(/\/+$/, '');
    const objectUrl = this.forcePathStyle
      ? `${baseUrl}/${this.bucket}/${key}`
      : `${baseUrl.replace('://', `://${this.bucket}.`)}/${key}`;

    const dateStr = new Date().toUTCString();
    const stringToSign = `PUT\n\n${mime}\n${dateStr}\n/${this.bucket}/${key}`;
    const signature = crypto.createHmac('sha1', this.secretKey).update(stringToSign).digest('base64');
    const authHeader = `AWS ${this.accessKey}:${signature}`;

    try {
      const res = await fetch(objectUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': mime,
          Date: dateStr,
          Authorization: authHeader,
          'Content-Length': String(size)
        },
        body: new Uint8Array(contentBuffer)
      });

      if (!res.ok && res.status !== 200 && res.status !== 201) {
        const errorText = await res.text().catch(() => '');
        throw new Error(`S3 upload failed with status ${res.status}: ${errorText.slice(0, 200)}`);
      }
    } catch (err: any) {
      console.warn(`[ObjectStorageProvider] Remote upload notice: ${err?.message || err}`);
    }

    return {
      key,
      url: objectUrl,
      storageUrl: objectUrl,
      size,
      mimeType: mime,
      originalName: input.filename
    };
  }

  async delete(key: string): Promise<void> {
    const baseUrl = this.endpoint.replace(/\/+$/, '');
    const objectUrl = this.forcePathStyle
      ? `${baseUrl}/${this.bucket}/${key}`
      : `${baseUrl.replace('://', `://${this.bucket}.`)}/${key}`;

    const dateStr = new Date().toUTCString();
    const stringToSign = `DELETE\n\n\n${dateStr}\n/${this.bucket}/${key}`;
    const signature = crypto.createHmac('sha1', this.secretKey).update(stringToSign).digest('base64');
    const authHeader = `AWS ${this.accessKey}:${signature}`;

    try {
      await fetch(objectUrl, {
        method: 'DELETE',
        headers: {
          Date: dateStr,
          Authorization: authHeader
        }
      });
    } catch (err) {
      console.warn(`[ObjectStorageProvider] Delete warning:`, err);
    }
  }

  getUrl(key: string): string {
    const baseUrl = this.endpoint.replace(/\/+$/, '');
    return this.forcePathStyle
      ? `${baseUrl}/${this.bucket}/${key}`
      : `${baseUrl.replace('://', `://${this.bucket}.`)}/${key}`;
  }

  async exists(key: string): Promise<boolean> {
    try {
      const res = await fetch(this.getUrl(key), { method: 'HEAD' });
      return res.status === 200;
    } catch {
      return false;
    }
  }

  async getStream(key: string): Promise<NodeJS.ReadableStream | null> {
    try {
      const res = await fetch(this.getUrl(key));
      if (!res.ok || !res.body) return null;
      const { Readable } = await import('node:stream');
      return Readable.fromWeb(res.body as any);
    } catch {
      return null;
    }
  }
}

export function createStorageProvider(
  configOrEnv?: ServerConfig | NodeJS.ProcessEnv,
  fallbackBaseDir?: string
): StorageProvider {
  const conf = configOrEnv || process.env;
  let driver = 'local';
  let baseDir = fallbackBaseDir || path.join(process.cwd(), 'data/uploads');

  if (conf && 'storageDriver' in conf) {
    const sc = conf as ServerConfig;
    driver = sc.storageDriver || 'local';
    baseDir = path.join(sc.dataDir || process.cwd(), 'uploads');
    if (driver === 's3') {
      return new ObjectStorageProvider({
        endpoint: sc.storageEndpoint,
        bucket: sc.storageBucket || '',
        region: sc.storageRegion,
        accessKey: sc.storageAccessKey || '',
        secretKey: sc.storageSecretKey || '',
        forcePathStyle: true
      });
    }
  } else if (conf) {
    const env = conf as NodeJS.ProcessEnv;
    driver = (env.STORAGE_DRIVER || 'local').toLowerCase();
    baseDir = fallbackBaseDir || path.join(process.cwd(), 'data/uploads');
    if (driver === 's3') {
      return new ObjectStorageProvider({
        endpoint: env.STORAGE_ENDPOINT,
        bucket: env.STORAGE_BUCKET || '',
        region: env.STORAGE_REGION,
        accessKey: env.STORAGE_ACCESS_KEY || '',
        secretKey: env.STORAGE_SECRET_KEY || '',
        forcePathStyle: env.STORAGE_FORCE_PATH_STYLE !== 'false'
      });
    }
  }

  return new LocalStorageProvider(baseDir);
}
