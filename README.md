# SSE Music Engine

A modular Node.js backend for resolving Spotify catalog URLs and enriching track metadata with independent lyrics and artwork providers. The project is designed so an application can call one API while provider implementations remain replaceable.

> This service does not download or extract Spotify-protected audio. Audio downloads must come from a separate source that explicitly authorizes downloading and the intended use.

## Requirements

- Node.js 22 or newer
- Spotify Developer application credentials (Client ID and Client Secret)

## Setup

```bash
cp .env.example .env
npm install
```

Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in `.env`, then run:

```bash
npm run dev
```

Default address: `http://localhost:3000`.

## API endpoints

- `GET /api/v1/health` — service and provider health summary
- `POST /api/v1/resolve` — resolve a Spotify track, album or playlist URL
- `GET /api/v1/tracks/:id` — retrieve track metadata
- `GET /api/v1/albums/:id` — retrieve album metadata and available tracks
- `GET /api/v1/playlists/:id` — retrieve playlist metadata and the first page of tracks
- `GET /api/v1/tracks/:id/lyrics` — look up plain and synchronized lyrics
- `GET /api/v1/tracks/:id/artwork` — return Spotify artwork image variants
- `GET /api/v1/providers` — report configured provider capabilities

### Lyrics lookup

The initial lyrics adapter uses LRCLIB's public lookup API. Results may include `plainLyrics`, `syncedLyrics` (LRC timestamp format), or an instrumental indication. Lyrics availability and reuse are subject to the provider's terms and applicable rights. A missing match is returned as `available: false`, not treated as a server error.

Example:

```http
GET /api/v1/tracks/SPOTIFY_TRACK_ID/lyrics
```

### Artwork lookup

Artwork is sourced from the image URLs included in Spotify catalog metadata. The API returns available sizes; it does not proxy or re-host the image files.

### Audio provider contract

The audio provider interface is in `src/providers/audio/`. The default provider intentionally reports `AUDIO_PROVIDER_NOT_CONFIGURED`. Implement an adapter only for a source whose terms explicitly permit downloading and your intended distribution/use. Do not use Spotify's API to extract protected streams.

## Provider architecture

- `src/providers/lyrics/` — lyrics provider contract and LRCLIB adapter
- `src/providers/artwork/` — artwork provider contract and Spotify artwork adapter
- `src/providers/audio/` — authorized audio provider contract and safe unconfigured default
- `src/services/` — provider orchestration and Spotify metadata services
- `src/controllers/` and `src/routes/` — HTTP layer

Each provider can be replaced without changing the API controllers.

## Tests

```bash
npm test
npm run check
```

## Security notes

- Keep `.env` private and never expose Spotify client credentials to browser code.
- Configure `CORS_ORIGINS` with only trusted application origins.
- Put authentication in front of public production deployments; the API currently uses rate limiting but does not implement user accounts.
- Respect Spotify API restrictions and the terms/licensing of every external provider.
