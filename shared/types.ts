export interface PlannedStopIntent {
  label: string;
  searchQuery: string;
  anchorQuery?: string;
  nearUserLocation?: boolean;
  whyItFits: string;
}

export interface PlanResponse {
  mode: 'gemini-live' | 'fallback';
  title: string;
  vibeSummary: string;
  travelMode: 'DRIVING' | 'WALKING';
  stops: PlannedStopIntent[];
  notice?: string;
}

export interface ResolvedStop {
  id: string;
  order: number;
  label: string;
  whyItFits: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  rating?: number;
  userRatingCount?: number;
  googleMapsURI?: string;
}
