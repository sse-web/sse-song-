import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import { getAudioFormat, normalizeOutputFormat } from './audio-format.js';

const MIME = { mp3: 'audio/mpeg', flac: 'audio/flac', wav: 'audio/wav', m4a: 'audio/mp4' };

function runFfmpeg(args, timeoutMs = 10 * 60 * 1000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-6000); });
    child.on('error', (error) => { clearTimeout(timer); reject(new Error(`FFmpeg could not start: ${error.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}: ${stderr.trim().slice(-1500)}`));
    });
  });
}

export class AudioProcessor {
  async inspect(inputPath) {
    if (!existsSync(inputPath)) throw new Error('Input audio file does not exist.');
    const metadata = await parseFile(inputPath, { duration: true });
    const file = statSync(inputPath);
    return {
      format: getAudioFormat(inputPath),
      sizeBytes: file.size,
      durationSeconds: metadata.format.duration ?? null,
      bitrate: metadata.format.bitrate ?? null,
      sampleRate: metadata.format.sampleRate ?? null,
      numberOfChannels: metadata.format.numberOfChannels ?? null,
      metadata: {
        title: metadata.common.title ?? null,
        artist: metadata.common.artist ?? null,
        album: metadata.common.album ?? null,
        albumArtist: metadata.common.albumartist ?? null,
        year: metadata.common.year ?? null,
        track: metadata.common.track?.no ?? null,
        disk: metadata.common.disk?.no ?? null
      }
    };
  }

  async process({ inputPath, outputPath, format = 'mp3', tags = {}, artworkPath = null }) {
    const outputFormat = normalizeOutputFormat(format);
    if (!existsSync(inputPath)) throw new Error('Input audio file does not exist.');
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', inputPath];
    if (artworkPath && existsSync(artworkPath)) args.push('-i', artworkPath);
    args.push('-map', '0:a:0', '-vn');

    const metadata = {
      title: tags.title, artist: tags.artist, album: tags.album,
      album_artist: tags.albumArtist, date: tags.year, track: tags.track
    };
    for (const [key, value] of Object.entries(metadata)) {
      if (value !== undefined && value !== null && String(value).trim()) args.push('-metadata', `${key}=${String(value).slice(0, 500)}`);
    }

    if (artworkPath && existsSync(artworkPath) && ['mp3', 'm4a'].includes(outputFormat)) {
      args.splice(args.indexOf('-vn'), 1);
      args.push('-map', '1:v:0', '-c:v', 'copy', '-disposition:v:0', 'attached_pic');
    }
    if (outputFormat === 'mp3') args.push('-c:a', 'libmp3lame', '-q:a', '2', '-id3v2_version', '3');
    if (outputFormat === 'flac') args.push('-c:a', 'flac');
    if (outputFormat === 'wav') args.push('-c:a', 'pcm_s16le');
    if (outputFormat === 'm4a') args.push('-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart');
    args.push(outputPath);
    await runFfmpeg(args);

    const output = await this.inspect(outputPath);
    return { ...output, format: { extension: outputFormat, mimeType: MIME[outputFormat] }, fileName: path.basename(outputPath) };
  }
}

export const audioProcessor = new AudioProcessor();
