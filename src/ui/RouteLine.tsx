import Svg, { Circle, Line, Polygon, Polyline, Rect } from 'react-native-svg';
import type { LatLng } from '../game';
import { ROUTE_LOOK, routeArt } from './routeFit';
import type { RouteLook } from './routeFit';

/** 인증 카드의 경로 그림. look: 선만 / 지도(구운 지형 위) / 밤. 웹 미리보기는 RouteLine.web.tsx 가 대신 그린다. */
export function RouteLine({ route, w, h, look = 'line', color }: { route: LatLng[]; w: number; h: number; look?: RouteLook; color?: string }) {
  const L = ROUTE_LOOK[look];
  const a = routeArt(route, w, h, look !== 'line');
  const c = color ?? L.line;
  const end = a.pts[a.pts.length - 1];
  const grid = look === 'line' ? [] : Array.from({ length: Math.ceil(Math.max(w, h) / 32) }, (_, i) => (i + 1) * 32);
  return (
    <Svg width={w} height={h}>
      {L.bg ? <Rect width={w} height={h} fill={L.bg} /> : null}
      {grid.map((v) => (
        <Line key={`v${v}`} x1={v} y1={0} x2={v} y2={h} stroke={L.grid} strokeWidth={1} />
      ))}
      {grid.map((v) => (
        <Line key={`h${v}`} x1={0} y1={v} x2={w} y2={v} stroke={L.grid} strokeWidth={1} />
      ))}
      {a.park.map((p, i) => (
        <Polygon key={`p${i}`} points={p} fill={L.park} />
      ))}
      {a.water.map((p, i) => (
        <Polygon key={`w${i}`} points={p} fill={L.water} />
      ))}
      {a.paths.map((p, i) => (
        <Polyline key={`r${i}`} points={p} fill="none" stroke={L.path} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {look === 'night' ? <Polyline points={a.line} fill="none" stroke={c} strokeOpacity={0.25} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" /> : null}
      <Polyline points={a.line} fill="none" stroke={c} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={a.pts[0][0]} cy={a.pts[0][1]} r={7} fill={L.dot} stroke={c} strokeWidth={4} />
      <Circle cx={end[0]} cy={end[1]} r={7} fill={c} />
    </Svg>
  );
}
