import { distToLineM, metersBetween, moveMeters, ring } from './geo';
import { mapZoneAt } from './mapData';
import type { TileZone } from './mapData';
import type { LatLng, YarnColor } from './types';

/**
 * 서울 그레이박스 지형. 좌표는 손으로 찍은 근삿값이다.
 * 실제 서비스에서는 도로·산책로 데이터나 크루원이 실제로 뛴 경로로 바꾼다.
 */
const P = (lat: number, lng: number): LatLng => ({ lat, lng });

export const SEOUL = { center: P(37.535, 127.02), south: 37.49, north: 37.59, west: 126.95, east: 127.13 };
/** 조이스틱·3D 화면을 처음 열 때의 자리. 구운 지형이 있는 서울숲 안. */
export const HOME_DEFAULT = P(37.5436, 127.0396);

export const RIVER: LatLng[] = [P(37.555, 126.895), P(37.533, 126.925), P(37.517, 126.955), P(37.512, 126.995), P(37.523, 127.02), P(37.53, 127.05), P(37.522, 127.085), P(37.53, 127.11)];
const NAMSAN = P(37.5512, 126.9882);
const PARKS: { c: LatLng; r: number }[] = [
  { c: P(37.5444, 127.0374), r: 700 }, // 서울숲
  { c: P(37.5097, 127.102), r: 750 }, // 석촌호수
  { c: P(37.5206, 127.1214), r: 900 }, // 올림픽공원
];

/** 구운 지형의 칸 종류 → 실 색. 트랙은 아직 전용 실이 없어 공원 실로 친다. 물 위에는 실을 두지 않는다. */
const ZONE_YARN: Record<TileZone, YarnColor> = { o: 'orange', b: 'blue', p: 'pink', g: 'green', t: 'pink', w: 'blue' };

/** 물 위인가. 구운 지형이 있으면 그걸로, 없으면 근사 한강으로 판단한다. */
export function isWater(p: LatLng): boolean {
  const z = mapZoneAt(p);
  return z ? z === 'w' : distToLineM(p, RIVER) < 320;
}

export function zoneOf(p: LatLng): YarnColor {
  const z = mapZoneAt(p);
  if (z) return ZONE_YARN[z];
  if (metersBetween(p, NAMSAN) < 1300) return 'green';
  if (distToLineM(p, RIVER) < 650) return 'blue';
  if (PARKS.some((k) => metersBetween(p, k.c) < k.r)) return 'pink';
  return 'orange';
}

export type Corridor = { id: string; name: string; main: YarnColor; line: LatLng[] };
const riverBank = (northM: number) => RIVER.slice(2).map((p) => moveMeters(p, 0, northM));
const CITY: LatLng[] = [P(37.577, 126.972), P(37.577, 126.999), P(37.563, 126.999), P(37.563, 126.972), P(37.577, 126.972)];

/** 사람들이 실제로 뛰는 길. 실은 주로 이 길을 따라 깔린다. */
export const CORRIDORS: Corridor[] = [
  { id: 'hangang-s', name: '한강 남단', main: 'blue', line: riverBank(-390) },
  { id: 'hangang-n', name: '한강 북단', main: 'blue', line: riverBank(390) },
  { id: 'namsan', name: '남산 둘레', main: 'green', line: ring(NAMSAN, 1100, 1100) },
  { id: 'seoulforest', name: '서울숲', main: 'pink', line: ring(PARKS[0].c, 480, 480, 16) },
  { id: 'seokchon', name: '석촌호수', main: 'pink', line: ring(PARKS[1].c, 520, 250, 18) },
  { id: 'olympic', name: '올림픽공원', main: 'pink', line: ring(PARKS[2].c, 700, 600, 20) },
  { id: 'cheonggye', name: '청계천', main: 'orange', line: [P(37.5693, 126.978), P(37.57, 127.0), P(37.5712, 127.023)] },
  { id: 'city', name: '도심', main: 'orange', line: CITY },
];
export const corridorById = (id: string) => CORRIDORS.find((c) => c.id === id);

/** 경로가 지나간 코스들. '코스 개척' 점수와 찜하기 판정에 쓴다. */
export function areasTouched(route: LatLng[], withinM = 150): string[] {
  return CORRIDORS.filter((c) => route.filter((p) => distToLineM(p, c.line) <= withinM).length >= Math.min(5, route.length)).map((c) => c.id);
}

/** 개발용 샘플 러닝. 건강 앱 연동 전까지 '오늘 한 운동' 목록으로 쓴다. */
const outAndBack = (line: LatLng[]) => line.concat(line.slice(0, -1).reverse());
export const SAMPLE_RUNS: { label: string; km: number; route: LatLng[] }[] = [
  { label: '반포 한강 왕복', km: 5, route: outAndBack(CORRIDORS[0].line.slice(1, 3)) },
  { label: '남산 둘레', km: 7, route: CORRIDORS[2].line },
  { label: '서울숲 한 바퀴', km: 3, route: CORRIDORS[3].line },
  { label: '석촌호수 두 바퀴', km: 5, route: CORRIDORS[4].line.concat(CORRIDORS[4].line) },
  { label: '도심 야간', km: 8, route: CITY },
  { label: '청계천에서 서울숲', km: 10, route: CORRIDORS[6].line.concat([PARKS[0].c], CORRIDORS[3].line) },
];
