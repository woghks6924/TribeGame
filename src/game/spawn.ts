import { CONFIG } from './config';
import { lineLengthM, metersBetween, moveMeters, pointAtM, toXY } from './geo';
import { seeded } from './rng';
import type { DayWorld, LatLng, MonsterKind, Rand, YarnColor, YarnSpawn } from './types';

/** 그날 몬스터가 나타난 곳의 색 → 몬스터 종류 */
const MONSTER_BY_ZONE: Record<YarnColor, Exclude<MonsterKind, 'thief'>> = { blue: 'slime', green: 'mushroom', orange: 'trash', pink: 'larva', gold: 'larva', silver: 'slime', white: 'larva' };
import { allTiles, latLngOf, tileAt } from './mapData';
import { CORRIDORS, SEOUL, isWater, zoneOf } from './world';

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

  // 구운 지형이 없는 곳: 손으로 찍은 코스를 따라
  for (const c of CORRIDORS) {
    const len = lineLengthM(c.line);
    for (let m = s.spacingM / 2; m < len; m += s.spacingM) {
      const roll = r();
      const p = jitter(pointAtM(c.line, m));
      if (roll < s.chance && !tileAt(p)) add(p);
    }
  }
  for (let i = 0; i < s.randomCount; i++) {
    const p = { lat: SEOUL.south + r() * (SEOUL.north - SEOUL.south), lng: SEOUL.west + r() * (SEOUL.east - SEOUL.west) };
    if (!tileAt(p)) add(p);
  }
  // 구운 지형이 있는 곳: 실제 길을 따라. 타일마다 씨앗이 따로라 지역이 늘어도 다른 곳 배치가 바뀌지 않는다.
  for (const t of allTiles()) {
    const tr = seeded((Math.imul(day, 2654435761) ^ Math.imul(t.tx, 73856093) ^ Math.imul(t.ty, 19349663)) >>> 0);
    let carry = tr() * s.tileSpacingM;
    // 번호를 타일 안에서만 매긴다. 다른 타일이 나중에 받아져도 이 타일의 실 ID는 그대로다.
    let n = 0;
    for (const line of t.paths) {
      for (let i = 0; i < line.length - 1; i++) {
        const [ax, ay] = line[i];
        const [bx, by] = line[i + 1];
        const seg = Math.hypot(bx - ax, by - ay);
        while (carry <= seg) {
          const u = carry / seg;
          const p = latLngOf(ax + (bx - ax) * u, ay + (by - ay) * u);
          const roll = tr();
          const gold = tr() < s.goldChance;
          if (roll < s.tileChance && !isWater(p)) yarns.push({ id: `${day}-t${t.key}-${n++}`, pos: p, color: gold ? 'gold' : zoneOf(p) });
          carry += s.tileSpacingM;
        }
        carry -= seg;
      }
    }
  }
  if (rain) for (let i = 0; i < s.silverCount; i++) add(jitter(onRandomCorridor(r)), 'silver');

  const hp = CONFIG.battle.bugHp;
  const pos = onRandomCorridor(r);
  const kind = MONSTER_BY_ZONE[zoneOf(pos)];
  return { day, rain, yarns, bug: { id: `bug-${day}`, kind, name: CONFIG.monsters[kind].name, pos, hp, maxHp: hp, hidden: false, daysLeft: 1 } };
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
      if (metersBetween(p, pos) > radiusM || isWater(p)) continue;
      out.push({ id: `lint-${day}-${i}-${j}`, pos: p });
    }
  }
  return out;
}
