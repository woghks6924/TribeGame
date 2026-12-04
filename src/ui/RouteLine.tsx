import Svg, { Circle, Polyline } from 'react-native-svg';
import type { LatLng } from '../game';
import { fitRoute } from './routeFit';

/** 인증 카드의 경로 선. 웹 미리보기는 RouteLine.web.tsx 가 대신 그린다. */
export function RouteLine({ route, w, h, color }: { route: LatLng[]; w: number; h: number; color: string }) {
  const pts = fitRoute(route, w, h);
  return (
    <Svg width={w} height={h}>
      <Polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={pts[0][0]} cy={pts[0][1]} r={7} fill="#FFFFFF" stroke={color} strokeWidth={4} />
      <Circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={7} fill={color} />
    </Svg>
  );
}
