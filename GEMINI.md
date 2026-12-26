# Islamabad AI Guide — Project Rules

- Always use TypeScript (`.ts` / `.tsx`); never introduce plain `.js` source files.
- Never hardcode API keys or secrets; always read from environment variables (`VITE_GOOGLE_MAPS_API_KEY`, `GEMINI_API_KEY`).
- Use modern Google Maps Platform APIs only: `@vis.gl/react-google-maps`, `AdvancedMarker` + `Pin`, Places API (New) `Place.searchByText`, and Routes API `Route.computeRoutes`. Never use legacy `Marker`, `PlacesService`, or `DirectionsService`.
- Never fabricate place names, addresses, ratings, or coordinates in LLM prompts or fallback data — all venue details must come from live Google Maps Platform API responses.
- Keep `server/index.ts` resilient: if `GEMINI_API_KEY` is missing or the network fails, fall back cleanly to the deterministic planner.
- Run `npm run typecheck` after every code change.
