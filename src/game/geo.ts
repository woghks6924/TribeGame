import type { LatLng } from './types';

const M_PER_DEG_LAT = 111_320;
const mPerDegLng = (lat: number) => M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);

/** 서울 범위에서는 평면 근사로 충분하다(오차 1% 미만). */
export function toXY(p: LatLng, origin: LatLng): { x: number; y: number } {
  return { x: (p.lng - origin.lng) * mPerDegLng(origin.lat), y: (p.lat - origin.lat) * M_PER_DEG_LAT };
}
export function metersBetween(a: LatLng, b: LatLng): number {
  const q = toXY(b, a);
  return Math.hypot(q.x, q.y);
}
export function moveMeters(p: LatLng, eastM: number, northM: number): LatLng {
  return { lat: p.lat + northM / M_PER_DEG_LAT, lng: p.lng + eastM / mPerDegLng(p.lat) };
}
export function distToLineM(p: LatLng, line: LatLng[]): number {
  if (line.length === 0) return Infinity;
  if (line.length === 1) return metersBetween(p, line[0]);
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const a = toXY(line[i], p);
    const b = toXY(line[i + 1], p);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, (-a.x * dx - a.y * dy) / len2));
    best = Math.min(best, Math.hypot(a.x + dx * t, a.y + dy * t));
  }
  return best;
}
export function lineLengthM(line: LatLng[]): number {
  let s = 0;
  for (let i = 0; i < line.length - 1; i++) s += metersBetween(line[i], line[i + 1]);
  return s;
}
/** 선을 따라 시작점에서 m미터 간 지점 */
export function pointAtM(line: LatLng[], m: number): LatLng {
  let left = m;
  for (let i = 0; i < line.length - 1; i++) {
    const seg = metersBetween(line[i], line[i + 1]);
    if (left <= seg && seg > 0) {
      const t = left / seg;
      return { lat: line[i].lat + (line[i + 1].lat - line[i].lat) * t, lng: line[i].lng + (line[i + 1].lng - line[i].lng) * t };
    }
    left -= seg;
  }
  return line[line.length - 1];
}
/** 닫힌 타원 고리. 첫 점을 끝에 한 번 더 넣는다. */
export function ring(center: LatLng, rxM: number, ryM: number, n = 24): LatLng[] {
  const pts: LatLng[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push(moveMeters(center, rxM * Math.cos(t), ryM * Math.sin(t)));
  }
  return pts;
}
