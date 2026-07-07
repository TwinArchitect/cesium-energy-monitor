# Demo Guide

## Purpose

This project is a front-end simulated geospatial energy operations twin. It is designed to demonstrate product direction, GIS rendering capability, scenario-based energy operations, and an AI-assisted decision workflow.

The current version is best used as an Upwork portfolio demo or early client concept demo. It is not presented as a production system yet.

## Current Demo Status

Phase 1 is complete. Deployment is pending unless a live URL is added here.

The demo currently includes:

- Cesium-based 3D globe visualization.
- Simulated renewable energy asset portfolio across North Africa, the Middle East, and South Europe.
- Scenario control for Normal Ops, Sandstorm Impact, Night Low Output, and High Price Risk.
- Weather and risk heatmap layer.
- Dynamic station visualization with output/status indicators.
- AI Grid Copilot panel for root cause, recommended action, urgency, confidence, and avoided-loss framing.
- AI Risk Signal panel for operational risk summary.
- Scenario Brief panel for guided storytelling.
- Optional Transmission Network overlay for infrastructure support context.
- Front-end simulated data so the demo can run without a live backend.

## Recommended Demo Flow

Use the demo as a guided operations story instead of showing every control at once.

1. Normal baseline

   Start with Normal Ops. Keep Transmission Network off. Show the healthy baseline, total output, station status, and low risk.

2. Sandstorm risk

   Switch to Sandstorm Impact. Show how the weather/risk heatmap changes and how affected stations increase. Use this step to explain weather-driven renewable output loss.

3. AI recommendation

   Expand AI Grid Copilot. Explain that the AI layer summarizes the root cause, urgency, confidence, recommended action, and expected avoided loss.

4. Transmission support layer

   Turn on Transmission Network only after the risk is understood. Use it as an explanation layer for cross-region support, asset density, dispatch paths, and telemetry signals. Do not keep it on from the beginning because it adds visual density.

5. Price risk

   Switch to High Price Risk. Explain that price exposure can appear before a full outage, allowing operators to protect revenue and prioritize high-margin or resilient assets.

## How To Present It

Suggested client-facing description:

> This is a front-end simulated geospatial energy operations twin designed to demonstrate the product concept, GIS rendering capability, and AI-assisted decision workflow. The next phase would connect real asset telemetry, weather forecasts, market pricing, and operator workflow systems.

## What Is Simulated

The current demo uses simulated front-end data for:

- Asset locations and capacities.
- Weather grid values.
- Station output and status.
- Market price risk.
- AI risk scoring and recommended actions.
- Transmission network support layer.

This is intentional for demo speed, portability, and Vercel deployment.

## Best-Fit Use Cases

This demo is suitable for showing:

- Renewable energy operations dashboard concepts.
- GIS-based risk monitoring.
- Weather-aware dispatch planning.
- AI-assisted grid operations workflow.
- Energy digital twin product direction.
- Investor, Upwork, or early client product concept validation.

## Current Limitations

The current version is not yet a production-grade system. Known limitations:

- Data is simulated unless remote API mode is enabled.
- AI recommendations are rule-based demo logic rather than a connected AI model.
- Transmission Network is a visual support layer, not a real power-flow solver.
- Heatmap data is generated for visual storytelling, not meteorological precision.
- Authentication, audit history, operator workflow, and persistence are not finalized.

## Demo Checklist

Before sharing the Vercel link:

- Confirm the current deployment URL and environment variables.
- Open the deployed page and confirm the globe renders.
- Verify Normal Ops loads without console errors.
- Toggle Weather Heatmap and ensure the heat field looks soft, not like a hard rectangle.
- Switch to Sandstorm Impact and confirm the AI Risk Signal updates.
- Open AI Grid Copilot and confirm text spacing is readable.
- Toggle Transmission Network and confirm it can be turned off again.
- Switch to High Price Risk and confirm the narrative remains clear.

## Suggested Next Polish Items

- Further soften the heatmap geometry so no rectangular footprint is visible.
- Tune Transmission Network to show fewer but more meaningful routes.
- Reduce noisy alert volume during demo mode.
- Add a one-click guided tour mode that automatically follows the recommended demo flow.
- Add a small "About this demo" modal for viewers who open the link without explanation.
