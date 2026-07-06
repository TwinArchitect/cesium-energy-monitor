# Roadmap

## Product Direction

The long-term direction is an AI-assisted geospatial energy operations twin for monitoring renewable assets, weather exposure, transmission support, market risk, and operator decisions in one 3D GIS interface.

The current project is a concept demo. The goal is to make the product direction visible enough for clients to understand what can be built next.

## Current Phase: Front-End Concept Demo

Status: mostly complete for initial client demonstration.

Delivered:

- Cesium 3D globe interface.
- Front-end simulated energy asset data.
- Scenario-based operation states.
- Weather/risk heatmap.
- Dynamic station visualization.
- AI Grid Copilot panel.
- AI Risk Signal panel.
- Scenario Brief panel.
- Optional Transmission Network overlay.
- English presentation UI.
- Vercel-friendly front-end deployment path.

Remaining polish:

- Remove any remaining rectangular heatmap footprint.
- Further refine Transmission Network so it feels purposeful rather than noisy.
- Reduce alert noise and make demo mode calmer.
- Improve responsive layout for smaller screens.
- Add a stronger guided demo path.

## Phase 1: Demo Hardening

Goal: make the demo stable, clear, and client-ready.

Planned work:

- Final heatmap visual polish.
- Final Cesium lifecycle stability pass.
- One-click guided tour.
- Cleaner default camera framing.
- Better collapsed panel states.
- More professional empty/loading/error states.
- Short in-app context text for public demo visitors.
- Vercel deployment validation.

Expected outcome:

The demo can be shared as a public project link and used in Upwork/client conversations.

## Phase 2: Real Data Integration

Goal: replace simulated data with real operational or public data sources.

Potential integrations:

- Asset registry or SCADA-like telemetry.
- Weather forecast API.
- Satellite or irradiance data.
- Market price data.
- Outage or maintenance events.
- Operator notes and incident logs.
- Supabase/Postgres backend persistence.

Expected outcome:

The application becomes a live operational monitoring prototype instead of a front-end-only concept demo.

## Phase 3: AI Decision Support

Goal: turn the AI layer from simulated decision logic into a connected decision-support workflow.

Possible AI capabilities:

- Risk summarization from telemetry, weather, and market data.
- Root cause explanation for asset underperformance.
- Weather-aware redispatch recommendations.
- Price exposure and revenue-risk alerts.
- Operator action queue generation.
- Incident summary and after-action review.
- Natural-language query over assets, alerts, and scenarios.

Important positioning:

AI should support operator decisions, not hide the underlying GIS and energy data. The strongest product story is GIS-first operations with AI-assisted decision intelligence on top.

## Phase 4: Production Platform

Goal: evolve the demo into a production-ready command center or SaaS platform.

Production features:

- Authentication and role-based access control.
- Multi-portfolio and multi-region support.
- Persistent incident history.
- Audit logs for AI recommendations and operator actions.
- Real-time event streaming.
- Scenario simulation and replay.
- Alert routing and workflow assignment.
- Data quality monitoring.
- Deployment observability.
- Enterprise configuration and theming.

Possible product forms:

- Renewable operations command center.
- Grid resilience monitoring dashboard.
- Weather-risk digital twin.
- Energy trading and dispatch decision-support tool.
- Infrastructure portfolio monitoring SaaS.

## Technical Roadmap

Short-term:

- Stabilize Cesium primitives and layer lifecycle.
- Improve heatmap shader and geometry masking.
- Simplify transmission overlay controls.
- Keep front-end deployment simple.

Mid-term:

- Add backend API for scenario calculation.
- Add database-backed assets and weather grid.
- Add real data ingestion jobs.
- Add server-side scenario snapshots.
- Add test coverage around scenario state and layer toggles.

Long-term:

- Add streaming telemetry.
- Add AI service integration.
- Add map layer permissions.
- Add project/workspace model.
- Add exportable reports and client-ready scenario summaries.

## Development Notes For Future Sessions

Current concept priority:

1. Keep the demo visually clean.
2. Avoid adding too many controls.
3. Use Transmission Network as a later explanatory layer, not a default visual.
4. Keep AI framed as decision intelligence, not magic automation.
5. Prefer client-demo clarity over technical maximalism.

Recommended next engineering task:

Finish the visual polish pass for heatmap and Transmission Network, then deploy to Vercel and verify the live URL.
