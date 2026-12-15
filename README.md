# Lahore AI Guide (Antigravity Workshop Demo)

A TypeScript + React + Express demo built for a 20-minute **Google Antigravity** workshop showcasing **Rules**, **Skills**, **Plugins**, and **MCP** with **Google Maps Platform** and the **Gemini API**.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your keys:
   - `VITE_GOOGLE_MAPS_API_KEY`: For prototyping, mint a free [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1) (no billing card or Cloud project required).
   - `GEMINI_API_KEY` *(optional)*: Enables live Gemini (`gemini-4-hydrogen`) planning. If omitted or offline, the app automatically switches to **Fallback Planner** while still querying live Google Maps Places.
3. Start the app:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173`.

## Antigravity Customizations Included
- `GEMINI.md` — Project-wide rules (TypeScript only, no hardcoded keys, modern Maps APIs, zero LLM-sourced place data).
- `.agents/skills/itinerary-feature/SKILL.md` — On-demand playbook for adding new planner features.
- `.agents/skills/workshop-precheck/SKILL.md` — Pre-stage readiness checklist.
- `WORKSHOP_CHEATSHEET.md` — Minute-by-minute 20-minute speaker script with copy-paste prompts.
