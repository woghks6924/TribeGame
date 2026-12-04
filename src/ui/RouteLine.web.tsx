import { createElement } from 'react';
import type { LatLng } from '../game';
import { fitRoute } from './routeFit';

/** 웹 미리보기용: 브라우저의 svg 를 그대로 쓴다. */
export function RouteLine({ route, w, h, color }: { route: LatLng[]; w: number; h: number; color: string }) {
  const pts = fitRoute(route, w, h);
  const last = pts[pts.length - 1];
  return createElement(
    'svg',
    { width: w, height: h },
    createElement('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: color, strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
    createElement('circle', { cx: pts[0][0], cy: pts[0][1], r: 7, fill: '#FFFFFF', stroke: color, strokeWidth: 4 }),
    createElement('circle', { cx: last[0], cy: last[1], r: 7, fill: color }),
  );
}
