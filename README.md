# SSE Music Engine

A modular Node.js backend for Spotify catalog metadata, independent lyrics/artwork lookup, and authorized audio processing. Phase 4 adds Redis-backed BullMQ processing and a separately deployable worker. Phase 5 integrates login with your existing SSE Accounts OpenID Connect provider and enforces per-user audio job ownership.

> This service does not download or extract Spotify-protected audio. Spotify catalog metadata is not a license to download or redistribute a recording. Only upload audio you own or are explicitly authorized to process.

## Requirements

- Node.js 22+
- Redis 6.2+ (managed Redis is suitable for deployment)
- FFmpeg installed on the API and worker host(s), available on `PATH` or configured with `FFMPEG_PATH`
- Shared persistent storage mounted at the same `AUDIO_STORAGE_DIR` path for API and worker processes
- Spotify Developer credentials for catalog metadata endpoints
- SSE Accounts OAuth client (confidential client) for Phase 5 authentication

## Setup

```bash
cp .env.example .env
npm install
```

Set `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `REDIS_URL`, and the Phase 5 SSE Accounts variables shown below. Start Redis, then run the API and worker in separate terminals:

```bash
npm run dev
npm run worker
```

The API listens on `http://localhost:3000` by default. In production, run the API and worker as separate services/processes. They must use the same Redis queue settings and shared persistent audio storage.

## API endpoints

- `GET /api/v1/health` — service and provider health summary
- `GET /api/v1/auth/login` — begin SSE Accounts sign-in (browser redirect)
- `GET /api/v1/auth/callback` — OAuth callback (registered redirect URI)
- `GET /api/v1/auth/me` — current signed-in user
- `POST /api/v1/auth/logout` — end the current session
- `POST /api/v1/resolve` — resolve a Spotify track, album or playlist URL
- `GET /api/v1/tracks/:id` — retrieve track metadata
- `GET /api/v1/albums/:id` — retrieve album metadata and available tracks
- `GET /api/v1/playlists/:id` — retrieve playlist metadata and the first page of tracks
- `GET /api/v1/tracks/:id/lyrics` — look up plain and synchronized lyrics
- `GET /api/v1/tracks/:id/artwork` — return Spotify artwork image variants
- `GET /api/v1/providers` — report configured provider capabilities
- `POST /api/v1/audio/process` — authenticated upload and queue an authorized audio file
- `GET /api/v1/audio/jobs/:id` — retrieve your own durable job status and output metadata
- `GET /api/v1/audio/jobs/:id/file` — download your own completed processed file

## Phase 5 — SSE Accounts authentication

SSE Music Engine uses the existing SSE Accounts site as its OpenID Connect identity provider. It does not create local passwords or store SSE Accounts passwords.

1. In the SSE Accounts developer/OAuth client management area, create a **confidential** OAuth client named `SSE Music Engine`.
2. Register the exact callback URL: `https://YOUR_API_DOMAIN/api/v1/auth/callback` (for local development, `http://localhost:3000/api/v1/auth/callback`).
3. Allow the `openid`, `profile`, and `email` scopes. Keep consent enabled unless you deliberately want a trusted/skip-consent application.
4. Copy the client ID and client secret into the API environment. The secret is a server-side credential and must never be placed in frontend JavaScript.
5. Set `SSE_ACCOUNTS_ISSUER` to the origin of your SSE Accounts site, without an extra path. The API discovers authorization, token, userinfo and JWKS endpoints from `/.well-known/openid-configuration`.
6. Set `CORS_ORIGINS` to your exact frontend origin(s), `AUTH_SUCCESS_REDIRECT_URL` to the page users should see after sign-in, and `AUTH_COOKIE_SECRET` to a newly generated random value of at least 32 characters.

The sign-in flow uses Authorization Code + PKCE (S256), random state and nonce, ID-token signature/issuer/audience/nonce validation against the discovered JWKS, and a server-side userinfo lookup. Only a random opaque session ID is placed in an HttpOnly cookie; session records live in Redis. The access and ID tokens are not retained as application sessions.

The browser must send credentials on API calls (for example, `fetch(url, { credentials: 'include' })`). Keep the API and frontend on the same site where possible so the `SameSite=Lax` cookie works naturally. The API allows credentialed CORS only for configured origins. Browser write requests with an Origin header are checked against the same allowlist.

All `/audio/*` endpoints require a valid SSE Accounts session. Each queued job stores its authenticated owner ID, and status/file lookups return not-found for another user's job. This avoids revealing whether another user's job ID exists. Redis must be shared by the API and worker so both can access session/job state.

### Phase 5 environment variables

- `SSE_ACCOUNTS_ISSUER` — SSE Accounts site origin used for OIDC discovery
- `SSE_ACCOUNTS_CLIENT_ID` / `SSE_ACCOUNTS_CLIENT_SECRET` — confidential OAuth client credentials
- `SSE_ACCOUNTS_REDIRECT_URI` — must exactly match the registered callback URL
- `SSE_ACCOUNTS_SCOPES` — defaults to `openid profile email`
- `AUTH_COOKIE_SECRET` — random secret, minimum 32 characters; never use the development default in production
- `AUTH_SESSION_TTL_SECONDS` — Redis session lifetime (default 7 days)
- `AUTH_SUCCESS_REDIRECT_URL` — frontend destination after successful login
- `CORS_ORIGINS` — exact trusted frontend origins

Production startup refuses the example issuer, missing OAuth credentials, or the development cookie secret. The API uses the SSE Accounts discovery document as the source of endpoint URLs; no endpoint paths are hardcoded except the documented discovery URL.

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
- Audio endpoints are authenticated and enforce per-user job ownership. Continue to treat job IDs as identifiers, not as secrets or authorization credentials.
- Validate uploaded files beyond their supplied MIME type before production exposure; client-provided MIME values can be spoofed.
- A remote audio provider may only be connected when its terms and licensing explicitly authorize the download and intended use. No Spotify audio extraction is implemented.
- Lyrics and artwork availability/reuse remain subject to their providers' terms and applicable rights.
