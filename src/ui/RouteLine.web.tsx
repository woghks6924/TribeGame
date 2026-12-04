import { createElement as e } from 'react';
import type { LatLng } from '../game';
import { ROUTE_LOOK, routeArt } from './routeFit';
import type { RouteLook } from './routeFit';

/** 웹 미리보기용: 브라우저의 svg 를 그대로 쓴다. 모양은 RouteLine.tsx 와 같게 유지한다. */
export function RouteLine({ route, w, h, look = 'line', color }: { route: LatLng[]; w: number; h: number; look?: RouteLook; color?: string }) {
  const L = ROUTE_LOOK[look];
  const a = routeArt(route, w, h, look !== 'line');
  const c = color ?? L.line;
  const end = a.pts[a.pts.length - 1];
  const grid = look === 'line' ? [] : Array.from({ length: Math.ceil(Math.max(w, h) / 32) }, (_, i) => (i + 1) * 32);
  const round = { strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return e(
    'svg',
    { width: w, height: h, style: { display: 'block' } },
    L.bg ? e('rect', { width: w, height: h, fill: L.bg }) : null,
    ...grid.map((v) => e('line', { key: `v${v}`, x1: v, y1: 0, x2: v, y2: h, stroke: L.grid, strokeWidth: 1 })),
    ...grid.map((v) => e('line', { key: `h${v}`, x1: 0, y1: v, x2: w, y2: v, stroke: L.grid, strokeWidth: 1 })),
    ...a.park.map((p, i) => e('polygon', { key: `p${i}`, points: p, fill: L.park })),
    ...a.water.map((p, i) => e('polygon', { key: `w${i}`, points: p, fill: L.water })),
    ...a.paths.map((p, i) => e('polyline', { key: `r${i}`, points: p, stroke: L.path, strokeWidth: 2.5, ...round })),
    look === 'night' ? e('polyline', { points: a.line, stroke: c, strokeOpacity: 0.25, strokeWidth: 14, ...round }) : null,
    e('polyline', { points: a.line, stroke: c, strokeWidth: 6, ...round }),
    e('circle', { cx: a.pts[0][0], cy: a.pts[0][1], r: 7, fill: L.dot, stroke: c, strokeWidth: 4 }),
    e('circle', { cx: end[0], cy: end[1], r: 7, fill: c }),
  );
}
