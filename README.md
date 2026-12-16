# SSE Music Engine

A modular Node.js backend for Spotify catalog metadata, independent lyrics/artwork lookup, and authorized audio processing. Phase 4 replaces the Phase 3 in-memory job registry with a Redis-backed BullMQ queue and a separately deployable worker.

> This service does not download or extract Spotify-protected audio. Spotify catalog metadata is not a license to download or redistribute a recording. Only upload audio you own or are explicitly authorized to process.

## Requirements

- Node.js 22+
- Redis 6.2+ (managed Redis is suitable for deployment)
- FFmpeg installed on the API and worker host(s), available on `PATH` or configured with `FFMPEG_PATH`
- Shared persistent storage mounted at the same `AUDIO_STORAGE_DIR` path for API and worker processes
- Spotify Developer credentials for catalog metadata endpoints

## Setup

```bash
cp .env.example .env
npm install
```

Set `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `REDIS_URL`. Start Redis, then run the API and worker in separate terminals:

```bash
npm run dev
npm run worker
```

The API listens on `http://localhost:3000` by default. In production, run the API and worker as separate services/processes. They must use the same Redis queue settings and shared persistent audio storage.

## API endpoints

- `GET /api/v1/health` — service and provider health summary
- `POST /api/v1/resolve` — resolve a Spotify track, album or playlist URL
- `GET /api/v1/tracks/:id` — retrieve track metadata
- `GET /api/v1/albums/:id` — retrieve album metadata and available tracks
- `GET /api/v1/playlists/:id` — retrieve playlist metadata and the first page of tracks
- `GET /api/v1/tracks/:id/lyrics` — look up plain and synchronized lyrics
- `GET /api/v1/tracks/:id/artwork` — return Spotify artwork image variants
- `GET /api/v1/providers` — report configured provider capabilities
- `POST /api/v1/audio/process` — upload and queue an authorized audio file
- `GET /api/v1/audio/jobs/:id` — retrieve durable job status and output metadata
- `GET /api/v1/audio/jobs/:id/file` — download a completed processed file

## Audio processing

Send `multipart/form-data` to `/api/v1/audio/process`:

- `audio` (required): audio file upload
- `artwork` (optional): JPEG, PNG or WebP cover image
- `format` (optional): `mp3` (default), `flac`, `wav` or `m4a`
- `tags` (optional): JSON object with `title`, `artist`, `album`, `albumArtist`, `year` and `track`

Example:

```bash
curl -X POST http://localhost:3000/api/v1/audio/process \\
  -F 'audio=@./my-authorized-audio-file.wav' \\
  -F 'artwork=@./cover.jpg' \\
  -F 'format=mp3' \\
  -F 'tags={"title":"Example","artist":"Artist","album":"Album"}'
```

The API returns HTTP `202` and a job ID. Poll the job endpoint until it is `completed` or `failed`, then request `output.downloadUrl`.

## Phase 4 architecture

- **BullMQ + Redis:** job state and queue records survive API/worker restarts while Redis retains its data.
- **Separate worker:** `npm run worker` runs FFmpeg jobs independently from HTTP request handling.
- **Retries:** failed jobs use configurable attempts and exponential backoff.
- **Concurrency/rate controls:** worker concurrency and queue processing rate are configurable.
- **Shared storage:** uploads, temporary files and processed outputs live under `AUDIO_STORAGE_DIR`. For multiple instances, mount the same durable volume at the same path on API and worker services.
- **Temporary input cleanup:** source and artwork files are removed after success or the final failed attempt; they remain available for configured retries.
- **Retention:** completed/failed queue records and processed outputs are periodically removed after `AUDIO_JOB_TTL_MS`.

### Important deployment notes

Redis persistence/backups must be enabled by the Redis host if you need job records to survive Redis loss. The audio files themselves are stored on the configured filesystem, not inside Redis. Do not use ephemeral container storage for production output files. If your hosting provider cannot mount shared persistent storage between the API and worker, deploy both processes on one persistent volume or implement an object-storage adapter before scaling horizontally.

The queue stores job state and retries; it does not make local files available across machines. Configure `AUDIO_STORAGE_DIR` identically for API and worker and ensure both processes can read/write it.

## Configuration

See `.env.example`:

- `REDIS_URL` — Redis connection URL (`redis://` or `rediss://`)
- `AUDIO_QUEUE_NAME` — BullMQ queue name; keep identical across services
- `AUDIO_STORAGE_DIR` — shared persistent storage root
- `AUDIO_JOB_TTL_MS` — retention period for completed/failed jobs and their output files
- `AUDIO_JOB_ATTEMPTS` — retry attempts (1–10)
- `AUDIO_WORKER_CONCURRENCY` — simultaneous jobs per worker process
- `AUDIO_WORKER_RATE_MAX` / `AUDIO_WORKER_RATE_DURATION_MS` — queue-level processing rate limit
- `MAX_AUDIO_UPLOAD_BYTES` — maximum upload size
- `FFMPEG_PATH` — FFmpeg executable path

## Tests

```bash
npm test
npm run check
```

## Security and provider policy

- Keep Spotify client credentials private; never expose them to browser code.
- Restrict `CORS_ORIGINS` to trusted origins.
- Add authentication and per-user job ownership checks before exposing this API publicly. The current API does not implement user accounts, so job IDs should not be treated as an authorization system.
- Validate uploaded files beyond their supplied MIME type before production exposure; client-provided MIME values can be spoofed.
- A remote audio provider may only be connected when its terms and licensing explicitly authorize the download and intended use. No Spotify audio extraction is implemented.
- Lyrics and artwork availability/reuse remain subject to their providers' terms and applicable rights.
