# Project Memory

This is the handoff document for any developer or AI agent continuing the project.

Read this before making product, architecture, or roadmap changes. The goal is to preserve the current project truth so future work does not drift back into old assumptions.

## Current Snapshot

Smart Grid Geospatial Twin is currently a front-end-first Cesium energy GIS concept demo.

Phase 1 is complete. The project has reached the point where it can demonstrate the product direction: renewable asset monitoring, weather/risk visualization, scenario storytelling, AI-assisted decision panels, and optional transmission context.

The project is not a production grid operations platform yet. It should be described as a demo/prototype unless Phase 2 real data integration has been completed.

## Phase 1 Delivered

Phase 1 delivered the demo experience:

- Cesium 3D globe interface.
- Scenario-based renewable energy operations story.
- Front-end generated asset and weather data.
- Normal Ops, Sandstorm Impact, Night Low Output, and High Price Risk scenarios.
- Weather/risk heatmap layer.
- Dynamic station visualization with output and status indicators.
- AI Grid Copilot panel with rule-based demo recommendations.
- AI Risk Signal and Scenario Brief panels.
- Optional Transmission Network overlay.
- Guided scenario progression for demo storytelling.
- English presentation UI suitable for Upwork/client concept review.
- Front-end-only default mode for quick local runs and simple deployment.

## Architecture Truth

The current default runtime path is front-end generated demo data:

```text
src/App.tsx
  -> buildDemoData()
  -> scenario state
  -> Cesium station, heatmap, transmission, and panel rendering
```

There is also an optional remote API path:

```text
src/App.tsx
  -> POST /api/calculate
  -> server/src/index.js
  -> server/src/simulator.js calculateForTime()
  -> Supabase assets + weather_grid read
  -> response rendered by Cesium UI
```

The active backend direction is request-based calculation. Supabase Realtime/SSE is not the primary runtime flow for the current demo.

## Code Map

Use these files as the main entry points:

- `src/App.tsx`: scenario definitions, demo data generation, remote API switch, guided tour state, main page composition.
- `src/components/viewer/CesiumViewer.tsx`: Cesium viewer setup and lifecycle.
- `src/components/viewer/StationLayer.tsx`: station rendering and visual state.
- `src/components/viewer/WeatherHeatmap.tsx`: weather/risk heatmap rendering.
- `src/components/panels/ControlPanel.tsx`: user-facing controls and layer toggles.
- `src/components/panels/AICopilotPanel.tsx`: AI copilot presentation panel.
- `src/components/panels/DemoBriefingPanel.tsx`: scenario storytelling panel.
- `src/components/panels/WeatherAlertPanel.tsx`: risk and revenue-loss summary panel.
- `src/store/useStore.ts`: shared UI/device state.
- `server/src/index.js`: optional Express API.
- `server/src/simulator.js`: optional request-time simulation calculations.
- `supabase/schema.sql`: optional Supabase schema.

## Legacy And Drift Warnings

Do not blindly treat these as current architecture truth:

- `src/hooks/useSupabaseRealtime.ts`: older Realtime-oriented hook. Some utility logic is still imported, but Realtime is not the primary flow.
- `src/hooks/useEnergyStations.ts`: old SSE station path placeholder; currently returns an empty disconnected state.
- `server/src/ticker.js`: old SSE/tick direction. It is not the active demo runtime.
- Realtime/SSE comments in old types or hooks: historical residue, not current product direction.

If future work wants streaming telemetry, design it as a Phase 3/Phase 4 architecture decision rather than reviving the old path by default.

## Decisions To Preserve

- Keep the default demo front-end only until real data integration is intentionally started.
- Keep Supabase/API mode optional so the demo remains portable and easy to deploy.
- Present the AI layer as decision support, not autonomous production control.
- Treat Transmission Network as a visual explanation layer, not a real power-flow solver.
- Prefer demo clarity over adding many controls or technical showpieces.
- Keep claims grounded in what the app actually does.

## Pitfalls Already Learned

- Early documents overstated 30k node streaming, 120 FPS guarantees, and AI autonomous decisioning. Do not reuse those claims unless implemented and verified.
- The original root README was a Vite template and did not describe the project.
- The old Supabase documentation made Realtime/SSE look like the main architecture, which no longer matches the app.
- Some code names still reflect older SSE/Realtime exploration. Cross-check with `src/App.tsx` and the current docs before summarizing architecture.
- For demo work, avoid adding backend dependencies unless the task explicitly targets remote API or real data integration.

## Current Best Next Work

Recommended Phase 1.5 work:

- Verify and polish deployed demo behavior.
- Reduce any remaining heatmap rectangular footprint.
- Make Transmission Network feel purposeful and not visually noisy.
- Confirm panel spacing, collapsed states, and smaller-screen behavior.
- Add or refine public-demo context only if it helps viewers understand the demo without a presenter.

Recommended Phase 2 work:

- Design the real data integration shape before coding.
- Decide whether data should come from Supabase/Postgres, public weather/market APIs, uploaded GeoJSON/CSV, or client-provided telemetry.
- Keep the first real-data slice narrow: assets + weather + one risk calculation is better than rebuilding the whole platform.

## Documentation Update Rule

Update documentation whenever a project node is completed or the architecture changes.

Minimum update set:

- Update `PROJECT_MEMORY.md` when current truth, architecture decisions, pitfalls, or handoff context changes.
- Update `ROADMAP.md` when a phase starts, completes, or changes priority.
- Update `DEMO_GUIDE.md` when the presentation flow, deployment status, or demo checklist changes.
- Update `README.md` only when setup, project positioning, or top-level docs change.
- Update `supabase/README.md` only when remote API or database behavior changes.

Do not turn this file into a commit log. Record durable handoff knowledge, not every small implementation detail.
