import { CONFIG } from './config';
import { distToLineM, lineLengthM, metersBetween, moveMeters, pointAtM, toXY } from './geo';
import { seeded } from './rng';
import type { DayWorld, LatLng, Rand, YarnSpawn } from './types';
import { CORRIDORS, RIVER, SEOUL, zoneOf } from './world';

function onRandomCorridor(r: Rand): LatLng {
  const c = CORRIDORS[Math.floor(r() * CORRIDORS.length)];
  return pointAtM(c.line, r() * lineLengthM(c.line));
}

/** 그날의 실 지도. 날짜만으로 정해지므로 크루원 모두 같은 지도를 본다. */
export function genDay(day: number): DayWorld {
  const r = seeded(day * 9973 + 17);
  const s = CONFIG.spawn;
  const rain = r() < s.rainChance;
  const yarns: YarnSpawn[] = [];
  const jitter = (p: LatLng) => moveMeters(p, (r() - 0.5) * 2 * s.jitterM, (r() - 0.5) * 2 * s.jitterM);
  const add = (pos: LatLng, forced?: YarnSpawn['color']) =>
    yarns.push({ id: `${day}-${yarns.length}`, pos, color: forced ?? (r() < s.goldChance ? 'gold' : zoneOf(pos)) });

  for (const c of CORRIDORS) {
    const len = lineLengthM(c.line);
    for (let m = s.spacingM / 2; m < len; m += s.spacingM) {
      if (r() < s.chance) add(jitter(pointAtM(c.line, m)));
    }
  }
  for (let i = 0; i < s.randomCount; i++) {
    add({ lat: SEOUL.south + r() * (SEOUL.north - SEOUL.south), lng: SEOUL.west + r() * (SEOUL.east - SEOUL.west) });
  }
  if (rain) for (let i = 0; i < s.silverCount; i++) add(jitter(onRandomCorridor(r)), 'silver');

  const hp = CONFIG.battle.bugHp;
  return { day, rain, yarns, bug: { id: `bug-${day}`, name: '좀벌레', pos: onRandomCorridor(r), hp, maxHp: hp, hidden: false, daysLeft: 1 } };
}

/**
 * 내 주변의 실밥. 50m 칸마다 그날의 씨앗으로 있고 없음이 정해진다. 강물 위에는 없다.
 * 실은 5km 러닝에 맞춰 드문드문 깔려 있어서, 걸어 다닐 때 심심하지 않게 하는 층이다.
 */
export function lintAround(day: number, pos: LatLng, radiusM: number): { id: string; pos: LatLng }[] {
  const L = CONFIG.lint;
  const o = toXY(pos, SEOUL.center);
  const cx = Math.round(o.x / L.cellM);
  const cy = Math.round(o.y / L.cellM);
  const n = Math.ceil(radiusM / L.cellM);
  const out: { id: string; pos: LatLng }[] = [];
  for (let i = cx - n; i <= cx + n; i++) {
    for (let j = cy - n; j <= cy + n; j++) {
      const r = seeded((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(day, 83492791)) >>> 0);
      if (r() >= L.chance) continue;
      const p = moveMeters(SEOUL.center, i * L.cellM + (r() - 0.5) * 30, j * L.cellM + (r() - 0.5) * 30);
      if (metersBetween(p, pos) > radiusM || distToLineM(p, RIVER) < 320) continue;
      out.push({ id: `lint-${day}-${i}-${j}`, pos: p });
    }
  }
  return out;
}
