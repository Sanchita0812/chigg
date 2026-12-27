import { CITY_COORDS } from "./types";

/**
 * Computes great-circle distance in km between two coordinates.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getCityCoords(city: string): { lat: number; lng: number } {
  const match = Object.keys(CITY_COORDS).find(
    (k) => k.toLowerCase() === city.trim().toLowerCase()
  );
  return match ? CITY_COORDS[match] : CITY_COORDS.Bengaluru;
}

/**
 * Delivery ETA = prep_minutes + distance-based travel time.
 * Travel time model: base 5 min dispatch/handoff + 4 min per km (~15 km/h urban traffic),
 * capped at 35 min travel for realistic city estimates.
 */
export function calculateTravelMinutes(distanceKm: number): number {
  const raw = Math.round(5 + distanceKm * 3.2);
  return Math.max(5, Math.min(35, raw));
}

export function calculateEta(
  prepMinutes: number,
  restLat: number,
  restLng: number,
  userLat: number,
  userLng: number
): { distance_km: number; travel_minutes: number; eta_minutes: number } {
  const distance_km = Number(haversineKm(restLat, restLng, userLat, userLng).toFixed(2));
  const travel_minutes = calculateTravelMinutes(distance_km);
  return {
    distance_km,
    travel_minutes,
    eta_minutes: prepMinutes + travel_minutes,
  };
}
