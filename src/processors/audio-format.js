import path from 'node:path';

const MIME_BY_EXT = {
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.wav': 'audio/wav',
  '.m4a': 'audio/mp4', '.mp4': 'audio/mp4', '.aac': 'audio/aac',
  '.ogg': 'audio/ogg', '.opus': 'audio/opus'
};

export function getAudioFormat(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return { extension: extension.replace('.', ''), mimeType: MIME_BY_EXT[extension] ?? 'application/octet-stream' };
}

export function normalizeOutputFormat(value) {
  const format = String(value || 'mp3').toLowerCase();
  const allowed = new Set(['mp3', 'flac', 'wav', 'm4a']);
  if (!allowed.has(format)) {
    const error = new Error(`Unsupported output format: ${format}`);
    error.statusCode = 400;
    error.code = 'UNSUPPORTED_AUDIO_FORMAT';
    throw error;
  }
  return format;
}
