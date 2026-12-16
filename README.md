# SSE Music Engine

A modular Node.js backend for resolving Spotify track, album and playlist URLs into catalog metadata. This Phase 1 release does **not** download or extract Spotify audio. Spotify metadata and authorized audio delivery are separate concerns; use only audio sources that grant the required download and redistribution rights.

## Requirements

- Node.js 22 or newer
- A Spotify Developer application with Client ID and Client Secret

## Setup

```bash
cp .env.example .env
npm install
```

Add `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` to `.env`, then run:

```bash
npm run dev
```

The server listens on `http://localhost:3000` by default.

## Endpoints

### Health

`GET /api/v1/health`

### Resolve a Spotify URL

`POST /api/v1/resolve`

```json
{ "url": "https://open.spotify.com/track/TRACK_ID" }
```

Accepts full `open.spotify.com` track, album and playlist URLs. Short links are not resolved in Phase 1.

### Direct metadata endpoints

- `GET /api/v1/tracks/:id`
- `GET /api/v1/albums/:id`
- `GET /api/v1/playlists/:id`

Playlist results include the tracks returned on the first page by Spotify. Pagination can be added in a later iteration.

## Example response

```json
{
  "success": true,
  "resource": {
    "type": "track",
    "id": "TRACK_ID",
    "url": "https://open.spotify.com/track/TRACK_ID"
  },
  "data": {
    "id": "TRACK_ID",
    "type": "track",
    "title": "Example title",
    "artists": [],
    "album": null,
    "durationMs": 180000,
    "isrc": null
  }
}
```

Actual fields depend on Spotify's response and resource availability.

## Configuration

See `.env.example`. Never commit `.env` or expose Spotify client credentials in browser code. Configure `CORS_ORIGINS` with only the origins that should call this API.

## Tests

```bash
npm test
npm run check
```

## Important implementation notes

- Uses Spotify's Client Credentials flow for server-to-server catalog metadata requests.
- Does not access, record, extract, or download Spotify's protected audio streams.
- Spotify API access and available fields are subject to Spotify's current developer terms, app eligibility and API restrictions.
- Audio download functionality must use a separately integrated provider that explicitly authorizes downloading and the intended use.
