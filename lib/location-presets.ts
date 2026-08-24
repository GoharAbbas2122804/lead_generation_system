export type LocationPreset = { id: string; label: string; country: string; lat: number; lng: number };

export const LOCATION_PRESETS: LocationPreset[] = [
  { id: 'new-york', label: 'New York, NY', country: 'United States', lat: 40.7128, lng: -74.006 },
  { id: 'los-angeles', label: 'Los Angeles, CA', country: 'United States', lat: 34.0522, lng: -118.2437 },
  { id: 'chicago', label: 'Chicago, IL', country: 'United States', lat: 41.8781, lng: -87.6298 },
  { id: 'toronto', label: 'Toronto, ON', country: 'Canada', lat: 43.6532, lng: -79.3832 },
  { id: 'london', label: 'London, UK', country: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
  { id: 'dubai', label: 'Dubai, UAE', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708 },
  { id: 'mumbai', label: 'Mumbai, India', country: 'India', lat: 19.076, lng: 72.8777 },
  { id: 'singapore', label: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { id: 'sydney', label: 'Sydney, Australia', country: 'Australia', lat: -33.8688, lng: 151.2093 },
];

export function findLocationPreset(value: string) {
  const normalized = value.trim().toLowerCase();
  return LOCATION_PRESETS.find((preset) => preset.label.toLowerCase() === normalized || preset.id === normalized);
}
