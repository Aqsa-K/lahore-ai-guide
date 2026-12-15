---
name: workshop-precheck
description: Pre-flight checklist to verify the Lahore AI Guide workshop repo is ready for a live stage demo (env vars, TypeScript typecheck, production build, and health check).
---

# Workshop Pre-Flight Check

Run these checks before going on stage:

1. Confirm `.env` exists (never print raw secret values — only report whether `VITE_GOOGLE_MAPS_API_KEY` and `GEMINI_API_KEY` are set or empty).
2. Run `npm run typecheck` and `npm run build` to verify zero TypeScript or Vite errors.
3. Remind the presenter of the active Gemini mode (`Gemini Live` if `GEMINI_API_KEY` is set, or `Fallback Planner` if unset) and confirm `npm run dev` starts cleanly on ports `5173` (web) and `3001` (API).
