import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import type { PlanResponse, PlannedStopIntent } from '../shared/types.js';

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT ?? 3001);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim();

const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Short catchy title for this Islamabad outing (3-6 words).',
    },
    vibeSummary: {
      type: 'string',
      description: 'One concise sentence summarizing the mood and flow of the plan.',
    },
    travelMode: {
      type: 'string',
      enum: ['DRIVING', 'WALKING'],
      description: 'Best travel mode between stops in Islamabad.',
    },
    stops: {
      type: 'array',
      minItems: 1,
      maxItems: 4,
      items: {
        type: 'object',
        properties: {
          label: {
            type: 'string',
            description: 'Short stop role like "Coffee Warm-Up" or "Evening Dinner".',
          },
          searchQuery: {
            type: 'string',
            description:
              'Generic Google Maps Places text search query in Islamabad (category + sector/neighborhood only, never invent specific business names). If anchorQuery is set, put just the venue category here (e.g., "dinner restaurant").',
          },
          anchorQuery: {
            type: 'string',
            description:
              'Optional named landmark, hotel, mall, or sector the user wants this stop near (e.g., "Serena Hotel Islamabad"). Leave empty if nearUserLocation is true or no specific anchor is mentioned.',
          },
          nearUserLocation: {
            type: 'boolean',
            description:
              'Set to true ONLY if the user explicitly asks for this stop near their current location, near me, or near their starting point. When true, set searchQuery to just the venue category (e.g., "pharmacy") and leave anchorQuery empty.',
          },
          whyItFits: {
            type: 'string',
            description: 'Short reason this stop fits the user prompt.',
          },
        },
        required: ['label', 'searchQuery', 'whyItFits'],
      },
    },
  },
  required: ['title', 'vibeSummary', 'travelMode', 'stops'],
} as const;

function buildFallbackPlan(prompt: string, reason: string): PlanResponse {
  const lower = prompt.toLowerCase();
  const travelMode: 'DRIVING' | 'WALKING' =
    lower.includes('walk') || lower.includes('stroll') || lower.includes('trail')
      ? 'WALKING'
      : 'DRIVING';

  // Split natural-language clauses ("X, then Y, ending with Z") into matching stop count
  const clauses = prompt
    .split(/\b(?:then|followed by|ending with|after that|and finally)\b|->/i)
    .map((part) => part.replace(/^[,.\s]+|[,.\s]+$/g, ''))
    .filter((part) => part.length > 2)
    .slice(0, 4);

  const rawParts = clauses.length > 0 ? clauses : [prompt.trim()];

  const stops: PlannedStopIntent[] = rawParts.map((clause, index) => {
    const anchorMatch = clause.match(/^(.*?)\b(?:near|around|close to|next to|by)\s+(.+)$/i);
    const shortLabel =
      clause.length > 34 ? `${clause.slice(0, 31).trim()}...` : clause;

    if (anchorMatch) {
      const categoryPart = anchorMatch[1].replace(/^[,.\s]+|[,.\s]+$/g, '') || 'restaurant';
      const rawAnchor = anchorMatch[2].replace(/^[,.\s]+|[,.\s]+$/g, '');
      const isUserLoc = /\b(?:my\s+)?(?:current\s+location|my\s+location|me|starting\s+(?:point|location)|here)\b/i.test(
        rawAnchor
      );
      if (isUserLoc) {
        return {
          label: `Stop ${index + 1}: ${shortLabel}`,
          searchQuery: categoryPart.replace(/\b(?:from|pickup|pick\s*up)\b/gi, '').trim() || categoryPart,
          nearUserLocation: true,
          whyItFits: `Searching for "${categoryPart}" right next to your starting location.`,
        };
      }
      const anchorQuery = /islamabad/i.test(rawAnchor) ? rawAnchor : `${rawAnchor} Islamabad`;
      return {
        label: `Stop ${index + 1}: ${shortLabel}`,
        searchQuery: categoryPart,
        anchorQuery,
        whyItFits: `Searching for "${categoryPart}" right near ${rawAnchor}.`,
      };
    }

    const hasIslamabad = /islamabad/i.test(clause);
    const searchQuery = hasIslamabad ? clause : `${clause} in Islamabad`;
    return {
      label: `Stop ${index + 1}: ${shortLabel}`,
      searchQuery,
      whyItFits: `Matched directly from your request: "${clause}".`,
    };
  });

  return {
    mode: 'fallback',
    title: stops.length === 1 ? 'Islamabad Spot Finder' : `Islamabad ${stops.length}-Stop Plan`,
    vibeSummary: `Parsed ${stops.length} stop${stops.length > 1 ? 's' : ''} directly from your prompt and queried live Google Maps Places in Islamabad.`,
    travelMode,
    stops,
    notice: reason,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(GEMINI_API_KEY),
  });
});

app.post('/api/plan', async (req, res) => {
  const prompt = String(req.body?.prompt ?? '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Please enter a prompt for your Islamabad outing.' });
    return;
  }

  if (!GEMINI_API_KEY) {
    res.json(
      buildFallbackPlan(
        prompt,
        'GEMINI_API_KEY is not set — running deterministic Fallback Planner (still using live Google Maps Places).'
      )
    );
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: [
        'You are a local Islamabad trip planner that converts a user vibe prompt into 1 to 4 Google Maps Places text search queries matching the number of stops the user asked for.',
        'IMPORTANT: Never invent or name specific businesses, addresses, ratings, or coordinates.',
        'Each searchQuery must be a descriptive category + Islamabad sector/neighborhood (e.g., "specialty coffee shop wifi F-7 Islamabad") so Google Maps Places API returns real live venues.',
      ].join(' '),
      input: `Plan an Islamabad outing for: "${prompt}"`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PLAN_SCHEMA,
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) {
      throw new Error('Empty response from Gemini API.');
    }

    const parsed = JSON.parse(rawText) as Omit<PlanResponse, 'mode'>;
    res.json({
      mode: 'gemini-live',
      ...parsed,
    } satisfies PlanResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Gemini error';
    console.warn('[api/plan] Falling back after Gemini error:', message);
    res.json(
      buildFallbackPlan(
        prompt,
        `Gemini API unavailable (${message}) — switched smoothly to Fallback Planner.`
      )
    );
  }
});

// Serve built frontend in production (e.g. Cloud Run)
const distDir = path.resolve(process.cwd(), 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Islamabad AI Guide API listening on http://localhost:${PORT}`);
  console.log(
    `Gemini mode: ${GEMINI_API_KEY ? 'LIVE (gemini-4-hydrogen)' : 'FALLBACK (set GEMINI_API_KEY in .env for live AI)'}`
  );
});
