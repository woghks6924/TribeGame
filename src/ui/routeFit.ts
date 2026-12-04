import { allTiles, latLngOf } from '../game';
import type { LatLng } from '../game';

/** 경로를 w×h 상자에 맞춘 점들로 바꾼다(위가 북쪽). */
export function fitRoute(route: LatLng[], w: number, h: number): [number, number][] {
  return routeArt(route, w, h, false).pts;
}

export type RouteLook = 'line' | 'map' | 'night';
export type RouteArt = { pts: [number, number][]; line: string; water: string[]; park: string[]; paths: string[] };

/**
 * 경로 그림에 필요한 점들. withMap 이면 구워 둔 지형(물·공원·길) 중 경로 둘레에 걸치는 것도 같은 축척으로 낸다.
 * 지형이 없는 곳은 빈 목록이라 그리는 쪽이 격자로 대신한다.
 */
export function routeArt(route: LatLng[], w: number, h: number, withMap: boolean): RouteArt {
  const lat0 = Math.min(...route.map((p) => p.lat));
  const lat1 = Math.max(...route.map((p) => p.lat));
  const lng0 = Math.min(...route.map((p) => p.lng));
  const lng1 = Math.max(...route.map((p) => p.lng));
  const k = Math.cos((lat0 * Math.PI) / 180);
  const sx = (lng1 - lng0) * k || 1e-6;
  const sy = lat1 - lat0 || 1e-6;
  const pad = 28;
  const sc = Math.min((w - pad * 2) / sx, (h - pad * 2) / sy);
  const ox = (w - sx * sc) / 2;
  const oy = (h - sy * sc) / 2;
  const at = (p: LatLng): [number, number] => [Math.round((ox + (p.lng - lng0) * k * sc) * 10) / 10, Math.round((h - oy - (p.lat - lat0) * sc) * 10) / 10];
  const str = (a: [number, number][]) => a.map((p) => p.join(',')).join(' ');
  const pts = route.map(at);
  const art: RouteArt = { pts, line: str(pts), water: [], park: [], paths: [] };
  if (!withMap) return art;
  const inside = (a: [number, number][]) => a.some(([x, y]) => x > -w * 0.2 && x < w * 1.2 && y > -h * 0.2 && y < h * 1.2);
  for (const t of allTiles()) {
    for (const sh of t.shapes) {
      const a = sh.r.map(([x, y]) => at(latLngOf(x, y)));
      if (!inside(a)) continue;
      (sh.k === 'water' ? art.water : art.park).push(str(a));
    }
    for (const line of [...t.paths, ...t.streams]) {
      const a = line.map(([x, y]) => at(latLngOf(x, y)));
      if (inside(a) && art.paths.length < 400) art.paths.push(str(a));
    }
  }
  return art;
}

/** 지도 모양별 색 */
export const ROUTE_LOOK: Record<RouteLook, { name: string; bg: string | null; grid: string; water: string; park: string; path: string; line: string; dot: string }> = {
  line: { name: '선만', bg: null, grid: 'transparent', water: 'transparent', park: 'transparent', path: 'transparent', line: '#2F52D9', dot: '#FFFFFF' },
  map: { name: '지도', bg: '#F6F0E0', grid: '#E6DCC3', water: '#B9D3F2', park: '#CFE3B4', path: '#FFFFFF', line: '#2F52D9', dot: '#FFFFFF' },
  night: { name: '밤', bg: '#161B2E', grid: '#252C47', water: '#1E2B55', park: '#1D3A33', path: '#2C3555', line: '#FFD84A', dot: '#161B2E' },
};
