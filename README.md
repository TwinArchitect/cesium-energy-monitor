# Smart Grid Geospatial Twin

AI-assisted geospatial energy operations demo built with React, Cesium, and TypeScript.

This project is currently a concept demo for presenting renewable energy portfolio monitoring, weather exposure, market risk, and operator decision support in a 3D GIS interface. It is designed for portfolio/client demonstration rather than production operation.

## Current Scope

The current demo includes:

- Cesium 3D globe visualization.
- Simulated renewable energy assets across North Africa, the Middle East, and South Europe.
- Scenario controls for Normal Ops, Sandstorm Impact, Night Low Output, and High Price Risk.
- Weather/risk heatmap layer.
- Dynamic station visualization with output and status indicators.
- AI Grid Copilot and AI Risk Signal panels driven by demo logic.
- Optional Transmission Network overlay for support context.
- Front-end simulated data by default, so the demo can run without a backend.

## Architecture

Default mode is front-end only:

```text
React + Cesium UI
  -> scenario state
  -> generated demo assets/weather grid
  -> Cesium station, heatmap, network, and panel rendering
```

Optional remote API mode:

```text
React + Cesium UI
  -> POST /api/calculate
  -> Node/Express server
  -> Supabase assets + weather_grid read
  -> request-time simulation result
  -> Cesium rendering
```

The backend path is request-based. It does not rely on Supabase Realtime/SSE as the primary runtime flow.

## Run Locally

Install dependencies:

```bash
pnpm install
```

Create `.env`:

```env
VITE_CESIUM_ION_TOKEN=<your Cesium Ion token>
```

Start the front-end demo:

```bash
pnpm dev
```

Open:

```text
http://localhost:5173
```

## Optional Remote API Mode

The app can call the local Node server instead of using generated front-end demo data.

Front-end `.env`:

```env
VITE_CESIUM_ION_TOKEN=<your Cesium Ion token>
VITE_USE_REMOTE_API=true
VITE_API_BASE_URL=http://localhost:3100
```

Server environment:

```env
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=<service role key>
```

Start the API server from `server/` according to its package scripts, then start the front end with `pnpm dev`.

See `supabase/README.md` for the database-backed API notes.

## Documentation

- `DEMO_GUIDE.md`: how to present the current demo.
- `PROJECT_MEMORY.md`: handoff memory for future developers and AI agents.
- `ROADMAP.md`: product and technical roadmap.
- `supabase/README.md`: optional Supabase-backed API setup.
- `AGENTS.md`: local agent operating rules for this repository.

## Verification

Useful commands:

```bash
pnpm build
pnpm lint
```

Run these when changing TypeScript/runtime behavior. Simple content or styling updates usually do not require a full build.
