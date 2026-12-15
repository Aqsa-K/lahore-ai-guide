---
name: itinerary-feature
description: Playbook for adding a new interactive itinerary filter, travel-mode toggle, or Lahore vibe preset to the Lahore AI Guide app. Use whenever asked to add a new planner mode, UI control, or filter to the map sidebar.
---

# Add an Itinerary Feature to Lahore AI Guide

Follow these steps in order when adding a new planner feature or UI control:

1. **Extend shared types first** in `shared/types.ts` if the API contract changes.
2. **Update the backend planner** in `server/index.ts`:
   - Pass any new user preference into the Gemini `interactions.create` prompt (`gemini-4-hydrogen`).
   - Mirror the preference in `buildFallbackPlan()` so offline/fallback mode still demonstrates the feature on stage.
   - Never ask Gemini to invent venue names, addresses, or coordinates — only search queries.
3. **Update the React UI** in `src/App.tsx` (and `src/styles.css`):
   - Keep controls compact and high-contrast so they remain readable on a projector.
   - Keep `<Map mapId="DEMO_MAP_ID">` and `AdvancedMarker` intact.
4. **Verify before finishing**:
   - Run `npm run typecheck && npm run build`.
   - Summarize the exact files changed in 3 bullet points.
