import { CONFIG } from './config';
import { distToLineM, metersBetween, moveMeters, toXY } from './geo';
import { seeded } from './rng';
import type { LatLng } from './types';
import { SEOUL, isWater } from './world';

/**
 * 쉼터: 지도 곳곳에 고정으로 놓인 장소(버스정류장, 편의점, 벤치, 급수대).
 * 날짜와 상관없이 늘 같은 자리에 있다. 들르면 하루에 한 번 보상을 준다(engine.ts 의 visitShelter).
 * 서울을 격자로 나누고 칸마다 씨앗으로 둘지 말지, 어디에 둘지 정한다.
 */
export type ShelterKind = 'bus_stop' | 'store' | 'bench' | 'fountain';
export type Shelter = { id: string; pos: LatLng; kind: ShelterKind };
export const SHELTER_KINDS: ShelterKind[] = ['bus_stop', 'store', 'bench', 'fountain'];
export const SHELTER_NAME: Record<ShelterKind, string> = { bus_stop: '버스정류장', store: '편의점', bench: '쉼터 벤치', fountain: '급수대' };

function shelterInCell(i: number, j: number): Shelter | null {
  const C = CONFIG.shelter;
  const r = seeded((Math.imul(i, 92837111) ^ Math.imul(j, 689287499) ^ 0x5bd1e995) >>> 0);
  if (r() >= C.chance) return null;
  const pos = moveMeters(SEOUL.center, (i + 0.15 + r() * 0.7) * C.cellM, (j + 0.15 + r() * 0.7) * C.cellM);
  if (isWater(pos)) return null;
  return { id: `sh:${i}:${j}`, pos, kind: SHELTER_KINDS[Math.floor(r() * SHELTER_KINDS.length)] };
}

/** p 에서 radiusM 안의 쉼터 */
export function sheltersAround(p: LatLng, radiusM: number): Shelter[] {
  const C = CONFIG.shelter;
  const o = toXY(p, SEOUL.center);
  const n = Math.ceil(radiusM / C.cellM) + 1;
  const ci = Math.floor(o.x / C.cellM);
  const cj = Math.floor(o.y / C.cellM);
  const out: Shelter[] = [];
  for (let i = ci - n; i <= ci + n; i++)
    for (let j = cj - n; j <= cj + n; j++) {
      const s = shelterInCell(i, j);
      if (s && metersBetween(p, s.pos) <= radiusM) out.push(s);
    }
  return out;
}

/** 경로를 따라 들를 수 있었던 쉼터(운동 기록을 가져올 때) */
export function sheltersAlong(route: LatLng[]): Shelter[] {
  if (route.length === 0) return [];
  const seen = new Map<string, Shelter>();
  const step = Math.max(1, Math.floor(route.length / 40));
  for (let k = 0; k < route.length; k += step)
    for (const s of sheltersAround(route[k], CONFIG.shelter.cellM * 1.5)) if (!seen.has(s.id) && distToLineM(s.pos, route) <= CONFIG.shelter.radiusM) seen.set(s.id, s);
  return [...seen.values()];
}
