import fs from 'node:fs/promises';

/** Accepted upload MIME types -> accepted file extensions. */
export const ALLOWED_MEDIA: Record<string, string[]> = {
  'audio/webm': ['webm', 'weba'],
  'audio/ogg': ['ogg', 'oga', 'opus'],
  'audio/mpeg': ['mp3'],
  'audio/mp4': ['m4a', 'mp4'],
  'audio/aac': ['aac'],
  'audio/wav': ['wav']
};

const MIME_ALIASES: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/opus': 'audio/ogg',
  'audio/x-aac': 'audio/aac',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav'
};

/** 'audio/webm;codecs=opus' -> 'audio/webm' (+ alias resolution). Returns '' when unusable. */
export function normalizeMime(mime?: string): string {
  if (!mime) return '';
  const base = mime.split(';')[0].trim().toLowerCase();
  return MIME_ALIASES[base] || base;
}

export function isAllowedMime(mime?: string): boolean {
  return Boolean(ALLOWED_MEDIA[normalizeMime(mime)]);
}

export function captureModeForMime(_mime: string): 'audio' {
  return 'audio';
}

export function extensionForMime(mime: string): string {
  return ALLOWED_MEDIA[normalizeMime(mime)]?.[0] || 'bin';
}

/** True when the original filename has no extension or an extension coherent with the MIME. */
export function filenameMatchesMime(filename: string | undefined, mime: string): boolean {
  if (!filename || !filename.includes('.')) return true;
  const ext = filename.split('.').pop()!.toLowerCase();
  return (ALLOWED_MEDIA[normalizeMime(mime)] || []).includes(ext);
}

export type Container = 'webm' | 'ogg' | 'mp3' | 'mp4' | 'aac' | 'wav';

/** Minimal magic-byte sniffing of the container format. */
export function sniffContainer(head: Uint8Array): Container | null {
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return 'webm';
  if (head.length >= 4 && head[0] === 0x4f && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53) return 'ogg';
  // RIFF .... WAVE
  if (head.length >= 12 && head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 && head[8] === 0x57 && head[9] === 0x41 && head[10] === 0x56 && head[11] === 0x45) return 'wav';
  // MP4 container (M4A / AAC)
  if (head.length >= 8 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) return 'mp4';
  // ADTS AAC: 12-bit sync 0xFFF with layer == 00 -> (head[1] & 0xF6) === 0xF0
  if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xf6) === 0xf0) return 'aac';
  // MP3 frame sync (11 bits 0xFFE)
  if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return 'mp3';
  // ID3v2 tag (used on both MP3 and AAC)
  if (head.length >= 3 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) return 'mp3';
  return null;
}

export function containerMatchesMime(container: Container | null, mime: string): boolean {
  const m = normalizeMime(mime);
  switch (container) {
    case 'webm':
      return m === 'audio/webm';
    case 'ogg':
      return m === 'audio/ogg';
    case 'mp3':
      return m === 'audio/mpeg' || m === 'audio/aac';
    case 'mp4':
      return m === 'audio/mp4' || m === 'audio/aac';
    case 'aac':
      return m === 'audio/aac' || m === 'audio/mp4';
    case 'wav':
      return m === 'audio/wav';
    default:
      return false;
  }
}

export async function readHead(filePath: string, bytes = 16): Promise<Uint8Array> {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = new Uint8Array(bytes);
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}
