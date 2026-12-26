import { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import type { PlanResponse, ResolvedStop } from '../shared/types';
import { RouteOverlay } from './components/RouteOverlay';

const ISLAMABAD_CENTER = { lat: 33.6844, lng: 73.0479 };
const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

const SAMPLE_PROMPTS = [
  'Quiet specialty coffee shop in F-7 with Wi-Fi, then dinner near Serena Hotel Islamabad',
  'Scenic visit near Faisal Mosque and Margalla Hills ending with rooftop chai',
  'Evening BBQ & dessert crawl around F-6 Markaz and F-10 Markaz',
];

function LahorePlannerWorkspace() {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [prompt, setPrompt] = useState(SAMPLE_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [stops, setStops] = useState<ResolvedStop[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [startLabel, setStartLabel] = useState<string>('');
  const [startInput, setStartInput] = useState<string>('');
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const selectedStop = stops.find((s) => s.id === selectedId) ?? null;

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationNote('Geolocation is unavailable here—type a starting place in Lahore below.');
      return;
    }
    setLocating(true);
    setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setStartLabel('My Current Location');
        setLocating(false);
        map?.panTo(loc);
        map?.setZoom(14);
      },
      (geoErr) => {
        setLocating(false);
        setLocationNote(
          `Browser location unavailable (${geoErr.message || 'blocked in embedded view'}). Open http://localhost:5173 in Chrome/Safari or type a starting spot below.`
        );
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  }, [map]);

  const handleSetCustomStart = useCallback(async () => {
    const query = startInput.trim();
    if (!query || !placesLib) return;
    setLocating(true);
    setLocationNote(null);
    try {
      const textQuery = /islamabad/i.test(query) ? query : `${query}, Islamabad`;
      const { places } = await placesLib.Place.searchByText({
        textQuery,
        fields: ['location', 'displayName'],
        locationBias: { center: ISLAMABAD_CENTER, radius: 20000 },
        maxResultCount: 1,
      });
      const match = places[0];
      if (!match?.location) {
        setLocationNote(`Couldn't find "${query}" in Islamabad. Try a nearby landmark.`);
        return;
      }
      const loc = { lat: match.location.lat(), lng: match.location.lng() };
      setUserLocation(loc);
      setStartLabel(match.displayName ?? query);
      setStartInput('');
      map?.panTo(loc);
      map?.setZoom(14);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lookup failed';
      setLocationNote(`Could not set start location (${msg}).`);
    } finally {
      setLocating(false);
    }
  }, [startInput, placesLib, map]);

  useEffect(() => {
    if (!map) return;
    const allPoints = [
      ...(userLocation ? [userLocation] : []),
      ...stops.map((s) => s.location),
    ];
    if (allPoints.length === 0) return;
    if (allPoints.length === 1) {
      map.panTo(allPoints[0]);
      map.setZoom(14);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const pt of allPoints) {
      bounds.extend(pt);
    }
    map.fitBounds(bounds, 70);
  }, [map, stops, userLocation]);

  const handlePlan = useCallback(
    async (textToPlan: string) => {
      const trimmed = textToPlan.trim();
      if (!trimmed) return;
      if (!placesLib) {
        setError('Google Maps Places library is still loading—try again in a second.');
        return;
      }

      setLoading(true);
      setError(null);
      setSelectedId(null);
      setRouteSummary(null);

      try {
        const res = await fetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: trimmed }),
        });
        if (!res.ok) {
          throw new Error(`Planner API returned ${res.status}`);
        }
        const planData = (await res.json()) as PlanResponse;
        setPlan(planData);

        // Resolve every stop via live Google Maps Places API (New) — zero LLM-sourced place data
        const resolved: ResolvedStop[] = [];
        const seenIds = new Set<string>();

        for (let i = 0; i < planData.stops.length; i++) {
          const intent = planData.stops[i];
          let searchCenter = i === 0 && userLocation ? userLocation : ISLAMABAD_CENTER;
          let searchRadius = 15000;
          let rankByDistance = false;

          const wantsUserLocationAnchor =
            Boolean(intent.nearUserLocation) ||
            /\b(?:current\s+location|my\s+location|near\s+me|starting\s+(?:point|location))\b/i.test(
              `${intent.anchorQuery ?? ''} ${intent.searchQuery}`
            );

          let finalTextQuery = intent.searchQuery;

          if (wantsUserLocationAnchor && userLocation) {
            // Anchor directly to the user's green 'S' starting pin and rank by closest distance
            searchCenter = userLocation;
            searchRadius = 1000;
            rankByDistance = true;
            finalTextQuery = intent.searchQuery
              .replace(
                /\b(?:from\s+)?(?:near|around|close\s+to|by)\s+(?:my\s+)?(?:current\s+location|location|me|starting\s+(?:point|location))\b/gi,
                ''
              )
              .trim() || intent.searchQuery;
          } else if (intent.anchorQuery) {
            // If the user requested this stop near a specific landmark/hotel, geocode that anchor first
            const { places: anchors } = await placesLib.Place.searchByText({
              textQuery: intent.anchorQuery,
              fields: ['location', 'displayName'],
              locationBias: {
                center: ISLAMABAD_CENTER,
                radius: 20000,
              },
              maxResultCount: 1,
            });
            const anchorLoc = anchors[0]?.location;
            if (anchorLoc) {
              searchCenter = { lat: anchorLoc.lat(), lng: anchorLoc.lng() };
              searchRadius = 1200;
              rankByDistance = true;
              finalTextQuery = `${intent.searchQuery} near ${intent.anchorQuery}`;
            }
          }

          const { places } = await placesLib.Place.searchByText({
            textQuery: finalTextQuery,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'rating',
              'userRatingCount',
              'googleMapsURI',
            ],
            locationBias: {
              center: searchCenter,
              radius: searchRadius,
            },
            ...(rankByDistance
              ? { rankPreference: placesLib.SearchByTextRankPreference.DISTANCE }
              : {}),
            maxResultCount: 5,
          });

          const match = places.find((p) => p.id && !seenIds.has(p.id) && p.location) ?? places[0];
          if (match?.location && match.id) {
            seenIds.add(match.id);
            resolved.push({
              id: match.id,
              order: resolved.length + 1,
              label: intent.label,
              whyItFits: intent.whyItFits,
              displayName: match.displayName ?? intent.label,
              formattedAddress: match.formattedAddress ?? 'Islamabad, Pakistan',
              location: {
                lat: match.location.lat(),
                lng: match.location.lng(),
              },
              rating: match.rating ?? undefined,
              userRatingCount: match.userRatingCount ?? undefined,
              googleMapsURI: match.googleMapsURI ?? undefined,
            });
          }
        }

        if (resolved.length === 0) {
          setError('No matching Islamabad places were returned by Google Maps Places API.');
        }
        setStops(resolved);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [placesLib, userLocation]
  );

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="header">
          <h1>Islamabad AI Guide</h1>
          <p>
            Describe a vibe in Islamabad. Gemini plans the search intents, and Google Maps Places +
            Routes plot live venues.
          </p>
          <div className="badge-row">
            <span className="badge">Google Maps Platform</span>
            {plan ? (
              <span className={`badge ${plan.mode === 'gemini-live' ? 'live' : 'fallback'}`}>
                {plan.mode === 'gemini-live' ? 'Gemini Live' : 'Fallback Planner'}
              </span>
            ) : (
              <span className="badge">Ready</span>
            )}
          </div>
        </div>

        <div className="location-card">
          <div className="location-row">
            {userLocation ? (
              <>
                <span style={{ color: '#34d399', fontWeight: 600 }}>
                  📍 Start: {startLabel || 'Current Location'}
                </span>
                <button
                  type="button"
                  className="loc-clear"
                  onClick={() => {
                    setUserLocation(null);
                    setStartLabel('');
                    setLocationNote(null);
                  }}
                >
                  Clear
                </button>
              </>
            ) : (
              <>
                <span style={{ color: '#94a3b8' }}>Starting point: Stop 1</span>
                <button
                  type="button"
                  className="loc-btn"
                  onClick={handleUseMyLocation}
                  disabled={locating}
                >
                  {locating ? 'Locating...' : '📍 Use My Location'}
                </button>
              </>
            )}
          </div>
          {!userLocation && (
            <form
              className="start-form"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSetCustomStart();
              }}
            >
              <input
                className="start-input"
                type="text"
                value={startInput}
                onChange={(e) => setStartInput(e.target.value)}
                placeholder="Or type start (e.g. Centaurus Mall, F-6 Markaz)"
              />
              <button
                className="start-set-btn"
                type="submit"
                disabled={locating || !placesLib || !startInput.trim()}
              >
                Set
              </button>
            </form>
          )}
          {locationNote && <div className="loc-note">{locationNote}</div>}
        </div>

        <form
          className="prompt-form"
          onSubmit={(e) => {
            e.preventDefault();
            void handlePlan(prompt);
          }}
        >
          <textarea
            className="prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Specialty coffee in F-7, then dinner near Serena Hotel..."
          />
          <button className="primary-btn" type="submit" disabled={loading || !placesLib}>
            {loading ? 'Planning Islamabad route...' : 'Plan My Islamabad Outing'}
          </button>
        </form>

        <div className="chips">
          <span className="chips-label">Workshop Demo Prompts</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              className="chip-btn"
              onClick={() => {
                setPrompt(sample);
                void handlePlan(sample);
              }}
            >
              {sample}
            </button>
          ))}
        </div>

        {plan?.notice && <div className="notice">{plan.notice}</div>}
        {error && <div className="error">{error}</div>}

        {plan && (
          <div className="plan-card">
            <h2>{plan.title}</h2>
            <p>{plan.vibeSummary}</p>
            {routeSummary && <p style={{ color: '#38bdf8', marginTop: 8 }}>{routeSummary}</p>}
          </div>
        )}

        <div className="stop-list">
          {stops.map((stop) => (
            <div
              key={stop.id}
              className={`stop-card ${selectedId === stop.id ? 'selected' : ''}`}
              onClick={() => {
                setSelectedId(stop.id);
                map?.panTo(stop.location);
              }}
            >
              <div className="stop-top">
                <span className="stop-num">{stop.order}</span>
                <div>
                  <div className="stop-title">{stop.displayName}</div>
                  <div className="stop-role">{stop.label}</div>
                </div>
              </div>
              <div className="stop-meta">
                {stop.whyItFits}
                <br />
                {stop.formattedAddress}
                {stop.rating ? ` · ★ ${stop.rating} (${stop.userRatingCount ?? 0})` : ''}
              </div>
              {stop.googleMapsURI && (
                <a
                  className="stop-link"
                  href={stop.googleMapsURI}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  Open in Google Maps ↗
                </a>
              )}
            </div>
          ))}
        </div>
      </aside>

      <main className="map-pane">
        <Map
          style={{ width: '100%', height: '100%' }}
          defaultCenter={ISLAMABAD_CENTER}
          defaultZoom={12}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          internalUsageAttributionIds={['gmp_git_agentskills_v1']}
        >
          {userLocation && (
            <AdvancedMarker position={userLocation} title="Your Starting Location">
              <Pin
                background="#34a853"
                borderColor="#137333"
                glyphColor="#ffffff"
                glyphText="S"
              />
            </AdvancedMarker>
          )}

          {stops.map((stop) => (
            <AdvancedMarker
              key={stop.id}
              position={stop.location}
              title={stop.displayName}
              onClick={() => setSelectedId(stop.id)}
            >
              <Pin
                background="#0ea5e9"
                borderColor="#0369a1"
                glyphColor="#ffffff"
                glyphText={String(stop.order)}
              />
            </AdvancedMarker>
          ))}

          {selectedStop && (
            <InfoWindow
              position={selectedStop.location}
              onCloseClick={() => setSelectedId(null)}
            >
              <div style={{ color: '#0f172a', maxWidth: 230 }}>
                <strong>
                  {selectedStop.order}. {selectedStop.displayName}
                </strong>
                <div style={{ fontSize: 12, marginTop: 4 }}>{selectedStop.formattedAddress}</div>
                {selectedStop.rating && (
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    ★ {selectedStop.rating} ({selectedStop.userRatingCount ?? 0} reviews)
                  </div>
                )}
              </div>
            </InfoWindow>
          )}

          {plan && (userLocation ? 1 : 0) + stops.length >= 2 && (
            <RouteOverlay
              startLocation={userLocation}
              stops={stops}
              travelMode={plan.travelMode}
              onRouteSummary={setRouteSummary}
            />
          )}
        </Map>
      </main>
    </div>
  );
}

export function App() {
  if (!MAPS_API_KEY) {
    return (
      <div className="setup-screen">
        <div className="setup-card">
          <h1>Islamabad AI Guide — 60-Second Key Setup</h1>
          <p style={{ color: '#94a3b8' }}>
            Add a Google Maps Platform API key to <code>.env</code> (no billing card needed for
            prototyping!).
          </p>
          <ol>
            <li>
              Open{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Demo Key
              </a>
              , sign in, accept the demo terms, and copy your key.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env</code> and set{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY=&lt;your-key&gt;</code>.
            </li>
            <li>
              Optionally set <code>GEMINI_API_KEY</code> for live Gemini planning (otherwise the
              built-in Fallback Planner runs automatically).
            </li>
            <li>
              Restart <code>npm run dev</code> and refresh this tab.
            </li>
          </ol>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'routes', 'marker']}
      region="PK"
      language="en"
    >
      <LahorePlannerWorkspace />
    </APIProvider>
  );
}
