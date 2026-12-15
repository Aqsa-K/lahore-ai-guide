import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import type { ResolvedStop } from '../../shared/types';

interface RouteOverlayProps {
  stops: ResolvedStop[];
  travelMode: 'DRIVING' | 'WALKING';
  onRouteSummary?: (summary: string | null) => void;
}

/**
 * Draws a multi-stop route using the modern Maps JS Routes API (`Route.computeRoutes`).
 * Uses refs + primitive keys to prevent render/quota loops.
 */
export function RouteOverlay({ stops, travelMode, onRouteSummary }: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastKeyRef = useRef<string>('');

  const routeKey =
    stops.length >= 2
      ? `${travelMode}|${stops.map((s) => `${s.location.lat.toFixed(5)},${s.location.lng.toFixed(5)}`).join(';')}`
      : '';

  useEffect(() => {
    const clearPolylines = () => {
      for (const line of polylinesRef.current) {
        line.setMap(null);
      }
      polylinesRef.current = [];
    };

    if (!map || !routesLib || !routeKey) {
      clearPolylines();
      onRouteSummary?.(null);
      lastKeyRef.current = '';
      return;
    }

    if (lastKeyRef.current === routeKey) {
      return;
    }

    let cancelled = false;
    const origin = stops[0].location;
    const destination = stops[stops.length - 1].location;
    const intermediates = stops.slice(1, -1).map((s) => ({ location: s.location }));

    const request = {
      origin,
      destination,
      ...(intermediates.length > 0 ? { intermediates } : {}),
      travelMode,
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    };

    // Route.computeRoutes is the modern replacement for legacy DirectionsService
    (routesLib as unknown as {
      Route: {
        computeRoutes: (req: typeof request) => Promise<{
          routes?: Array<{
            createPolylines: () => google.maps.Polyline[];
            distanceMeters?: number;
            durationMillis?: number;
            viewport?: google.maps.LatLngBounds;
          }>;
        }>;
      };
    }).Route.computeRoutes(request)
      .then((result) => {
        if (cancelled) return;
        lastKeyRef.current = routeKey;
        clearPolylines();

        const route = result.routes?.[0];
        if (!route) {
          onRouteSummary?.(null);
          return;
        }

        const lines = route.createPolylines();
        for (const line of lines) {
          line.setOptions({
            strokeColor: '#38bdf8',
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          line.setMap(map);
        }
        polylinesRef.current = lines;

        if (route.viewport) {
          map.fitBounds(route.viewport, 60);
        }

        const km = route.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) : null;
        const mins = route.durationMillis ? Math.round(route.durationMillis / 60000) : null;
        if (km && mins) {
          onRouteSummary?.(`${km} km · ~${mins} min (${travelMode.toLowerCase()})`);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        lastKeyRef.current = routeKey;
        console.warn('[RouteOverlay] computeRoutes unavailable:', err);
        onRouteSummary?.(null);
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, routeKey, travelMode, stops, onRouteSummary]);

  return null;
}
