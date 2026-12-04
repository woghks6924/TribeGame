import type { LatLng } from '../game';

/** 경로를 w×h 상자에 맞춘 점들로 바꾼다(위가 북쪽). */
export function fitRoute(route: LatLng[], w: number, h: number): [number, number][] {
  const lat0 = Math.min(...route.map((p) => p.lat));
  const lat1 = Math.max(...route.map((p) => p.lat));
  const lng0 = Math.min(...route.map((p) => p.lng));
  const lng1 = Math.max(...route.map((p) => p.lng));
  const k = Math.cos((lat0 * Math.PI) / 180);
  const sx = (lng1 - lng0) * k || 1e-6;
  const sy = lat1 - lat0 || 1e-6;
  const sc = Math.min((w - 24) / sx, (h - 24) / sy);
  const ox = (w - sx * sc) / 2;
  const oy = (h - sy * sc) / 2;
  return route.map((p) => [ox + (p.lng - lng0) * k * sc, h - oy - (p.lat - lat0) * sc]);
}
