# Roadmap

## Product Direction

The long-term direction is an AI-assisted geospatial energy operations twin for monitoring renewable assets, weather exposure, transmission support, market risk, and operator decisions in one 3D GIS interface.

The current project is a concept demo. The goal is to make the product direction visible enough for clients to understand what can be built next.

For handoff context, read `PROJECT_MEMORY.md` before changing roadmap priorities.

## Phase 1: Front-End Concept Demo

Status: completed.

Delivered:

- Cesium 3D globe interface.
- Front-end generated energy asset and weather data.
- Scenario-based operation states.
- Weather/risk heatmap.
- Dynamic station visualization.
- AI Grid Copilot panel.
- AI Risk Signal panel.
- Scenario Brief panel.
- Optional Transmission Network overlay.
- Guided scenario progression.
- English presentation UI.
- Front-end-only default run path for simple demo and deployment.

Outcome:

The project can be used as an Upwork/client concept demo for GIS rendering capability, renewable operations storytelling, and AI-assisted decision workflow direction.

## Phase 1.5: Demo Polish And Deployment

Goal: make the completed Phase 1 demo more stable, calmer, and easier to share publicly.

Recommended work:

- Verify the deployed link once deployment is configured.
- Remove any remaining rectangular heatmap footprint.
- Refine Transmission Network density and route meaning.
- Reduce alert noise during demo mode.
- Improve smaller-screen panel behavior.
- Improve collapsed panel states.
- Add a small public-demo context affordance only if needed.
- Keep the front-end deployment path simple.

Expected outcome:

The demo can be shared as a public project link and used confidently in Upwork/client conversations.

## Phase 2: Real Data Integration

Goal: replace selected simulated data with real operational or public data sources without losing the demo clarity.

Potential integrations:

- Asset registry or SCADA-like telemetry.
- Weather forecast API.
- Satellite or irradiance data.
- Market price data.
- Outage or maintenance events.
- Operator notes and incident logs.
- Supabase/Postgres backend persistence.

Recommended first slice:

Start with a narrow real-data path: assets, weather, and one risk calculation. Avoid rebuilding the full architecture around streaming until the actual data source and product need are clear.

Expected outcome:

The application becomes a live operational monitoring prototype instead of a front-end-only concept demo.

## Phase 3: AI Decision Support

Goal: turn the AI layer from rule-based demo logic into connected decision-support workflow.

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
- Real-time event streaming if the product need justifies it.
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

## Development Notes For Future Sessions

Current priorities:

1. Keep the demo visually clean.
2. Avoid adding too many controls.
3. Use Transmission Network as a later explanatory layer, not a default visual.
4. Keep AI framed as decision intelligence, not magic automation.
5. Prefer client-demo clarity over technical maximalism.
6. Update `PROJECT_MEMORY.md` when a phase completes or architecture truth changes.
