import { CONFIG } from './config';
import { lineLengthM, moveMeters, pointAtM } from './geo';
import { seeded } from './rng';
import type { DayWorld, LatLng, Rand, YarnSpawn } from './types';
import { CORRIDORS, SEOUL, zoneOf } from './world';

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
