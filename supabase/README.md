# Supabase API Notes

Supabase is optional in the current project.

By default, the front end runs with generated demo data and does not need a live database. Remote API mode can be enabled when you want the Node server to read Supabase tables and return request-time simulation results to the Cesium UI.

## Runtime Flow

```text
Front end
  -> POST /api/calculate
  -> server/src/index.js
  -> calculateForTime()
  -> read Supabase assets + weather_grid
  -> return simulated assets, weather grid, totals, and weather metadata
```

This is a request-based calculation path. Supabase Realtime/SSE is not the active primary flow for the current demo.

## Required Tables

The server reads:

- `assets`
- `weather_grid`

The simulator code also contains helpers for `simulator_state`, but the current `/api/calculate` path primarily depends on static asset and weather-grid rows.

## Environment

Server `.env`:

```env
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=<service role key>
```

Front-end `.env` for remote mode:

```env
VITE_USE_REMOTE_API=true
VITE_API_BASE_URL=http://localhost:3100
VITE_CESIUM_ION_TOKEN=<your Cesium Ion token>
```

Keep the Supabase service role key server-side only. Do not expose it to the browser or commit it to git.

## API Endpoints

Health check:

```http
GET /api/health
```

Calculate one scenario frame:

```http
POST /api/calculate
Content-Type: application/json

{
  "timestamp": "2026-07-07T12:00:00.000Z",
  "weatherType": "sunny"
}
```

Calculate a 24-hour preview:

```http
POST /api/day-preview
Content-Type: application/json

{
  "startTimestamp": "2026-07-07T00:00:00.000Z"
}
```

## Positioning

Use this path for a database-backed prototype. For quick demos, Vercel previews, and Upwork portfolio sharing, the front-end generated demo mode is simpler and more portable.
