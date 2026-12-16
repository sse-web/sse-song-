# SSE Music Engine

A modular Node.js backend for resolving Spotify catalog URLs and enriching track metadata with independent lyrics and artwork providers. Phase 3 adds a job-based audio processing pipeline for audio files that the caller owns or is explicitly authorized to process.

> This service does not download or extract Spotify-protected audio. Upload only audio you own or are authorized to process. Spotify catalog metadata is not a license to download or redistribute a recording.

## Requirements

- Node.js 22 or newer
- FFmpeg installed on the host and available on `PATH` (or set `FFMPEG_PATH`)
- Spotify Developer application credentials for catalog metadata endpoints

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env`. Default API address: `http://localhost:3000`.

## API endpoints

- `GET /api/v1/health` — service and provider health summary
- `POST /api/v1/resolve` — resolve a Spotify track, album or playlist URL
- `GET /api/v1/tracks/:id` — retrieve track metadata
- `GET /api/v1/albums/:id` — retrieve album metadata and available tracks
- `GET /api/v1/playlists/:id` — retrieve playlist metadata and the first page of tracks
- `GET /api/v1/tracks/:id/lyrics` — look up plain and synchronized lyrics
- `GET /api/v1/tracks/:id/artwork` — return Spotify artwork image variants
- `GET /api/v1/providers` — report configured provider capabilities
- `POST /api/v1/audio/process` — upload and queue an authorized audio file for processing
- `GET /api/v1/audio/jobs/:id` — retrieve processing status and output metadata
- `GET /api/v1/audio/jobs/:id/file` — download a completed processed file

### Audio processing (Phase 3)

Send `multipart/form-data` to `/api/v1/audio/process`:

- `audio` (required): audio file upload
- `artwork` (optional): JPEG, PNG or WebP image to embed where the output container supports attached artwork
- `format` (optional): `mp3` (default), `flac`, `wav` or `m4a`
- `tags` (optional): JSON object with `title`, `artist`, `album`, `albumArtist`, `year` and `track`

Example using curl:

```bash
curl -X POST http://localhost:3000/api/v1/audio/process \\
  -F 'audio=@./my-authorized-audio-file.wav' \\
  -F 'artwork=@./cover.jpg' \\
  -F 'format=mp3' \\
  -F 'tags={"title":"Example","artist":"Artist","album":"Album"}'
```

The API responds with HTTP `202` and a job ID. Poll the job endpoint until `status` is `completed` or `failed`, then use the returned `output.downloadUrl`. Jobs and generated files are held locally and expire after `AUDIO_JOB_TTL_MS` (default 24 hours). The job registry is in memory: a process restart clears job status, so this phase is intended for a single instance and is not yet a durable distributed queue.

### Processing details

- Uses FFmpeg for transcoding to MP3, FLAC, WAV or M4A.
- Uses `music-metadata` to inspect the input/output and report duration, bitrate, sample rate, channels and common tags.
- Applies supplied metadata tags during conversion.
- Accepts optional cover art for embedding in MP3/M4A outputs when supported by FFmpeg/container codecs.
- Removes temporary source uploads after processing and removes expired job files.

### Audio provider contract

The provider interface remains in `src/providers/audio/`. The default provider intentionally reports `AUDIO_PROVIDER_NOT_CONFIGURED`. Phase 3 processes uploaded files; it does not add a remote download provider. A provider adapter may be added only for a source whose terms explicitly permit downloading and the intended use. Never use Spotify's API to extract protected streams.

## Lyrics and artwork

- Lyrics: LRCLIB may return plain lyrics, synchronized LRC lyrics, or an instrumental indication. Availability and reuse are subject to provider terms and applicable rights.
- Artwork: artwork URLs are sourced from Spotify catalog metadata; the API does not proxy or re-host those images.

## Configuration

See `.env.example`. Important Phase 3 settings:

- `FFMPEG_PATH` — FFmpeg executable path
- `AUDIO_STORAGE_DIR` — local storage root
- `AUDIO_JOB_TTL_MS` — job/file retention window
- `MAX_AUDIO_UPLOAD_BYTES` — maximum uploaded audio file size

## Tests

```bash
npm test
npm run check
```

## Production notes

- Keep `.env` private and never expose Spotify client credentials to browser code.
- Configure `CORS_ORIGINS` with only trusted application origins.
- Put authentication and per-user authorization in front of public deployments; the API currently does not implement user accounts.
- Configure persistent storage and a durable queue before running multiple instances. Local in-memory jobs are not shared across replicas.
- Respect Spotify API restrictions and the terms/licensing of every external provider and audio file.
