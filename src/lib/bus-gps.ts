export const GPS_PUSH_INTERVAL_MS = 10_000;

export const ABUJA_ROUTE_WAYPOINTS: { lat: number; lng: number }[] = [
  { lat: 9.0765, lng: 7.3986 },
  { lat: 9.0722, lng: 7.4214 },
  { lat: 9.0688, lng: 7.4451 },
  { lat: 9.0644, lng: 7.4682 },
  { lat: 9.0579, lng: 7.4895 },
  { lat: 9.0668, lng: 7.4951 },
  { lat: 9.0824, lng: 7.4958 },
  { lat: 9.0765, lng: 7.4714 },
];

export type GpsFix = {
  latitude: number;
  longitude: number;
  speed_kmh: number;
};

export function metersPerSecondToKmh(speed: number | null | undefined): number {
  if (speed == null || Number.isNaN(speed) || speed < 0) return 0;
  return Math.round(speed * 3.6 * 10) / 10;
}

export function haversineKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateSpeedKmh(
  previous: GpsFix | null,
  next: { latitude: number; longitude: number },
  elapsedMs: number,
): number {
  if (!previous || elapsedMs <= 0) return 0;
  const km = haversineKm(
    { lat: previous.latitude, lng: previous.longitude },
    { lat: next.latitude, lng: next.longitude },
  );
  return Math.round((km / (elapsedMs / 3_600_000)) * 10) / 10;
}

export function nextAbujaFix(step: number): GpsFix {
  const points = ABUJA_ROUTE_WAYPOINTS;
  const from = points[step % points.length];
  const to = points[(step + 1) % points.length];
  const t = 0.35;
  return {
    latitude: from.lat + (to.lat - from.lat) * t,
    longitude: from.lng + (to.lng - from.lng) * t,
    speed_kmh: 28 + (step % 5) * 2,
  };
}

export function secondsAgo(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.round((now - then) / 1000));
}

export function formatCoord(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(5);
}
