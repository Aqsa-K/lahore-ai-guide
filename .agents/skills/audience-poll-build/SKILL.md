---
name: audience-poll-build
description: Fetches the live winning Rule, Feature/Skill, and speaker-picked wildcards from the hosted Antigravity Workshop Poll on Cloud Run and applies them to the Lahore AI Guide app. Use whenever asked to fetch audience votes, apply crowd suggestions, or build the poll winners live.
---

# Live Audience Poll → Build Playbook

When asked to fetch and apply the audience's live workshop votes:

1. **Fetch the live winners** from the hosted Cloud Run endpoint:
   ```bash
   curl -sS https://antigravity-workshop-poll-811348738091.asia-south1.run.app/api/winner
   ```
2. **Announce the winners clearly** to the presenter/audience in 2–3 short lines:
   - Winning Rule (`winningRule.title` + vote count)
   - Winning Feature (`winningFeature.title` + vote count)
   - Any speaker-approved wildcards (`pickedWildcards` — ignore unpicked wildcards!)
3. **Apply the winning Rule** by adding a concise bullet to `GEMINI.md` and implementing its effect in the app.
4. **Apply the winning Feature** (and any speaker-picked wildcard) following `.agents/skills/itinerary-feature/SKILL.md`:
   - Keep TypeScript strict, never hardcode API keys, and keep both `Gemini Live` and `Fallback Planner` working.
   - Never fabricate Google Maps venue names, addresses, or coordinates.
5. **Verify cleanly**:
   - Run `npm run typecheck && npm run build`.
   - Report the exact files changed so the presenter can refresh `http://localhost:5173` live!
