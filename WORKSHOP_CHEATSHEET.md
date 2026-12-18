# 20-Minute Antigravity Workshop Cheat Sheet (Lahore Edition)

**Project:** `lahore-ai-guide` (TypeScript + React + Google Maps Platform + Gemini API)  
**Goal:** Show how Antigravity combines **Rules**, **Skills**, **Plugins**, and **MCP** to build and ship a real AI + Google Maps app in 20 minutes.

---

## Live Audience Poll (Hosted on Cloud Run)
- **Audience Voting Page (QR code is on Slide 2):** `https://antigravity-workshop-poll-811348738091.asia-south1.run.app/`
- **Speaker Leaderboard & Moderation (star safe wildcards / Reset Votes before going on stage):** `https://antigravity-workshop-poll-811348738091.asia-south1.run.app/speaker`
- **Live Agent Winner JSON API:** `https://antigravity-workshop-poll-811348738091.asia-south1.run.app/api/winner`

**Live Stage Prompt (triggers `.agents/skills/audience-poll-build/SKILL.md` automatically!):**
> Fetch the live audience poll winners and apply the winning Rule and Feature to Lahore AI Guide.

---

## Before Going on Stage (5 mins prep)
1. Open this folder (`lahore-ai-guide`) as your active workspace in Antigravity.
2. Copy `.env.example` → `.env`:
   - Paste your free **Google Maps Demo Key** (`https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1`) into `VITE_GOOGLE_MAPS_API_KEY`.
   - Optionally paste `GEMINI_API_KEY` (if Wi-Fi drops, the app auto-switches to **Fallback Planner** while still plotting real Lahore places!).
3. Run `npm run dev` and open `http://localhost:5173`. Click one Lahore prompt so the map renders cleanly.
4. Optional: in Antigravity chat, run `"Run the workshop-precheck skill"` to verify everything is green.

---

## Minute-by-Minute Run of Show

### 0:00 – 2:00 | Intro & Mental Model
- Show the running **Lahore AI Guide** in the browser (`http://localhost:5173`).
- Click one demo chip (e.g., *Gulberg coffee → Liberty Market dinner*) and watch real Lahore pins + route appear.
- Explain the 4 building blocks in one breath:
  - **Rules (`GEMINI.md`)** = always-on project guardrails.
  - **Skills (`.agents/skills/*/SKILL.md`)** = on-demand playbooks (loaded via *progressive disclosure*).
  - **Plugins** = official bundles (show `Google Maps Platform` & `Gemini API` plugins).
  - **MCP** = live external tools/docs the agent can call directly.

### 2:00 – 6:00 | Demo 1: Always-On Rules (`GEMINI.md`)
- Open `GEMINI.md` (~10 lines — easy to read on the projector).
- Point out the rules: *TypeScript only, no hardcoded keys, modern Maps APIs only, no hallucinated place data*.
- **Copy-paste prompt in Antigravity:**
  > Add a fourth Lahore demo prompt chip for a weekend family outing around Model Town Park and Gulberg, following our project rules.
- Show that Antigravity respects `GEMINI.md` automatically and runs `npm run typecheck`.

### 6:00 – 11:00 | Demo 2: Custom Skill + Progressive Disclosure
- Open `.agents/skills/itinerary-feature/SKILL.md`.
- Explain **progressive disclosure**: Antigravity only sees the skill's name + description until a matching request arrives, keeping context lean.
- **Copy-paste prompt in Antigravity:**
  > Add a Driving vs Walking travel-mode toggle to the sidebar so users can switch how the Lahore route is computed.
- Point out on screen as Antigravity automatically reads `itinerary-feature/SKILL.md`, updates `shared/types.ts`, `server/index.ts`, and `src/App.tsx`, and runs `npm run typecheck && npm run build`.
- Refresh `http://localhost:5173` and toggle Driving ↔ Walking live!

### 11:00 – 16:00 | Demo 3: MCP + Official Plugins (The "Wow" Moment)
- **Easiest zero-auth MCP demo (`gemini-api-docs` MCP, installed with the Gemini API plugin):**
  - **Copy-paste prompt in Antigravity:**
    > Use the Gemini API docs MCP to check how streaming works with `interactions.create` in TypeScript, and summarize the event loop in 5 lines.
  - Highlight why this matters: **no stale training data**—the agent queries live, authoritative docs over MCP.
- **Optional Bonus MCP finale (if you're signed into Google Cloud):**
  - **Copy-paste prompt in Antigravity:**
    > Use the Cloud Run MCP to list my projects or deploy this built app live.

### 16:00 – 18:00 | Scaling to a Team
- Show the `.agents/` folder in Git: Rules & Skills travel with your repository.
- Mention **Plugins** (packaging Rules + Skills + MCP together) and **Hooks** (`hooks.json`) for deterministic lifecycle automation.

### 18:00 – 20:00 | Q&A & Takeaway
- Share the repo link and remind attendees they can grab a free **Maps Demo Key** in 60 seconds with no billing card to try it at home.
