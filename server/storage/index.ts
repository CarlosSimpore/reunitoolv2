import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { ServerConfig } from '../config';

export interface StoredFile {
  key: string;
  storageKey?: string;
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
  exists(keyOrUrl: string): Promise<boolean>;
  getStream(keyOrUrl: string): Promise<NodeJS.ReadableStream | null>;
  getSignedUrl(keyOrUrl: string, expiresInSeconds?: number): Promise<string>;
  getUrl(key: string): string;
}

/**
 * Local filesystem storage provider (private directory, development and test)
 */
export class LocalStorageProvider implements StorageProvider {
  readonly driver = 'local' as const;
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = path.resolve(baseDir || path.join(process.cwd(), 'data/uploads'));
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

    return {
      key,
      storageKey: key,
      url: key,
      storageUrl: key,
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
    return path.basename(key);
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

  async getSignedUrl(keyOrUrl: string, _expiresInSeconds = 900): Promise<string> {
    const baseKey = path.basename(keyOrUrl.replace(/^\/+/, ''));
    return `/api/files/download?key=${encodeURIComponent(baseKey)}`;
  }
}

/**
 * Official AWS SDK S3 / MinIO compatible object storage provider for production workloads.
 * Supports AWS S3, MinIO and S3-compatible object storage via SigV4.
 */
export class ObjectStorageProvider implements StorageProvider {
  readonly driver = 's3' as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(opts: {
    endpoint?: string;
    bucket: string;
    region?: string;
    accessKey: string;
    secretKey: string;
    forcePathStyle?: boolean;
  }) {
    if (!opts.bucket) {
      throw new Error('STORAGE_BUCKET is required for ObjectStorageProvider');
    }
    if (!opts.accessKey || !opts.secretKey) {
      throw new Error('STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY are required for ObjectStorageProvider');
    }

    this.bucket = opts.bucket;

    const s3Config: {
      region: string;
      credentials: { accessKeyId: string; secretAccessKey: string };
      forcePathStyle: boolean;
      endpoint?: string;
    } = {
      region: opts.region || 'eu-west-3',
      credentials: {
        accessKeyId: opts.accessKey,
        secretAccessKey: opts.secretKey
      },
      forcePathStyle: opts.forcePathStyle ?? true
    };

    if (opts.endpoint) {
      s3Config.endpoint = opts.endpoint;
    }

    this.client = new S3Client(s3Config);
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

    // Must execute PutObjectCommand via official AWS SDK.
    // If PutObjectCommand fails: MUST THROW (never swallow or return StoredFile on failure).
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: contentBuffer,
      ContentType: mime,
      ContentLength: size
    });

    await this.client.send(cmd);

    return {
      key,
      storageKey: key,
      url: key,
      storageUrl: key,
      size,
      mimeType: mime,
      originalName: input.filename
    };
  }

  async delete(key: string): Promise<void> {
    const cleanKey = key.replace(/^\/+/, '');
    const cmd = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: cleanKey
    });
    await this.client.send(cmd);
  }

  getUrl(key: string): string {
    return key.replace(/^\/+/, '');
  }

  async exists(key: string): Promise<boolean> {
    try {
      const cleanKey = key.replace(/^\/+/, '');
      const cmd = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey
      });
      await this.client.send(cmd);
      return true;
    } catch {
      return false;
    }
  }

  async getStream(key: string): Promise<NodeJS.ReadableStream | null> {
    try {
      const cleanKey = key.replace(/^\/+/, '');
      const cmd = new GetObjectCommand({
        Bucket: this.bucket,
        Key: cleanKey
      });
      const res = await this.client.send(cmd);
      if (!res.Body) return null;
      return res.Body as NodeJS.ReadableStream;
    } catch {
      return null;
    }
  }

  async getSignedUrl(key: string, expiresInSeconds = 900): Promise<string> {
    const cleanKey = key.replace(/^\/+/, '');
    const cmd = new GetObjectCommand({
      Bucket: this.bucket,
      Key: cleanKey
    });
    return getSignedUrl(this.client, cmd, { expiresIn: expiresInSeconds });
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
        forcePathStyle: sc.storageForcePathStyle ?? true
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
