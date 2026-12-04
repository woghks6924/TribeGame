import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry, Vector2 } from 'three';
import { distToTilePathsM, mapZoneAt, tileAt } from '../game/mapData';
import type { MapTile, ShapeKind, XY } from '../game/mapData';
import { toXY } from '../game/geo';
import { seeded } from '../game/rng';
import { CORRIDORS, RIVER, SEOUL, zoneOf } from '../game/world';
import { distToLineM, moveMeters } from '../game/geo';
import type { LatLng } from '../game';

/**
 * 3D 세계의 좌표계. 원점은 서울 중심, x가 동쪽, -z가 북쪽.
 * 포켓몬고처럼 캐릭터를 실제보다 크게 보이게 하려고 지도 12m를 1칸으로 줄인다.
 */
export const M_PER_UNIT = 12;
export function toWorld(p: LatLng): [number, number] {
  const q = toXY(p, SEOUL.center);
  return [q.x / M_PER_UNIT, -q.y / M_PER_UNIT];
}

/** 선을 따라 일정한 폭의 띠를 만든다(강, 길). */
export function ribbon(line: LatLng[], widthM: number, y: number): BufferGeometry {
  const pts = line.map(toWorld);
  const half = widthM / M_PER_UNIT / 2;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    pos.push(pts[i][0] + nx * half, y, pts[i][1] + nz * half, pts[i][0] - nx * half, y, pts[i][1] - nz * half);
    if (i < pts.length - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export type Prop = { key: string; x: number; z: number; kind: 'building' | 'tree'; w: number; h: number };
const CELL_M = 60;

/**
 * 내 주변의 건물과 나무. 칸마다 씨앗이 정해져 있어서 같은 자리에는 늘 같은 것이 선다.
 * 도심에는 건물, 산과 공원에는 나무. 길 위에는 아무것도 두지 않는다.
 */
export function propsAround(me: LatLng, radiusM: number): Prop[] {
  const out: Prop[] = [];
  const o = toXY(me, SEOUL.center);
  const cx = Math.round(o.x / CELL_M);
  const cy = Math.round(o.y / CELL_M);
  const n = Math.ceil(radiusM / CELL_M);
  for (let i = cx - n; i <= cx + n; i++) {
    for (let j = cy - n; j <= cy + n; j++) {
      const r = seeded((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0);
      const p = moveMeters(SEOUL.center, i * CELL_M + (r() - 0.5) * 20, j * CELL_M + (r() - 0.5) * 20);
      const roll = r();
      const tile = tileAt(p);
      const [x, z] = toWorld(p);
      if (tile) {
        // 구운 지형: 길 위·물 위·트랙에는 두지 않는다.
        const zt = mapZoneAt(p);
        if (zt === 'w' || zt === 't' || distToTilePathsM(p, tile) < 14) continue;
        if (zt === 'o' && roll < 0.55) out.push({ key: `${i}:${j}`, x, z, kind: 'building', w: 1.6 + r() * 1.8, h: 1 + r() * r() * 7 });
        const treeRate = zt === 'g' ? 0.7 : zt === 'p' ? 0.45 : zt === 'b' ? 0.15 : 0;
        if (zt !== 'o' && roll < treeRate) out.push({ key: `${i}:${j}`, x, z, kind: 'tree', w: 0.8 + r() * 0.6, h: 1.6 + r() * 1.4 });
        continue;
      }
      const zone = zoneOf(p);
      if (distToLineM(p, RIVER) < 330 || CORRIDORS.some((c) => distToLineM(p, c.line) < 45)) continue;
      if (zone === 'orange' && roll < 0.55) out.push({ key: `${i}:${j}`, x, z, kind: 'building', w: 1.6 + r() * 1.8, h: 1 + r() * r() * 7 });
      if (zone !== 'orange' && roll < 0.4) out.push({ key: `${i}:${j}`, x, z, kind: 'tree', w: 0.8 + r() * 0.6, h: 1.6 + r() * 1.4 });
    }
  }
  return out;
}
/** propsAround를 다시 계산해야 하는지 판단하는 열쇠. 한 칸 넘게 움직였을 때만 바뀐다. */
export function cellKey(me: LatLng): string {
  const o = toXY(me, SEOUL.center);
  return `${Math.round(o.x / (CELL_M * 2))}:${Math.round(o.y / (CELL_M * 2))}`;
}

/* ---------- 구운 지형 타일 ---------- */

/** 여러 선(지도 m 좌표)을 띠 하나로 합친다. */
export function ribbonsM(lines: XY[][], widthM: number, y: number): BufferGeometry {
  const half = widthM / M_PER_UNIT / 2;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const line of lines) {
    const pts = line.map(([mx, my]) => [mx / M_PER_UNIT, -my / M_PER_UNIT]);
    const base = pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      pos.push(pts[i][0] + nx * half, y, pts[i][1] + nz * half, pts[i][0] - nx * half, y, pts[i][1] - nz * half);
      if (i < pts.length - 1) {
        const k = base + i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export type TileGeometry = { areas: Partial<Record<ShapeKind, ShapeGeometry>>; paths: BufferGeometry; streams: BufferGeometry };
const tileCache = new Map<string, TileGeometry>();

/**
 * 타일 하나의 3D 모양. 한 번 만들면 다시 쓴다.
 * 면은 XY 평면에 (동, 북)으로 그리고, 화면에서 x축으로 -90도 눕히면 z = -북이 되어 toWorld와 맞는다.
 */
export function tileGeometry(tile: MapTile): TileGeometry {
  const hit = tileCache.get(tile.key);
  if (hit) return hit;
  const byKind: Partial<Record<ShapeKind, Shape[]>> = {};
  for (const s of tile.shapes) {
    const shape = new Shape(s.r.map(([mx, my]) => new Vector2(mx / M_PER_UNIT, my / M_PER_UNIT)));
    (byKind[s.k] ??= []).push(shape);
  }
  const areas: TileGeometry['areas'] = {};
  for (const k of Object.keys(byKind) as ShapeKind[]) areas[k] = new ShapeGeometry(byKind[k]!);
  const out = { areas, paths: ribbonsM(tile.paths, 7, 0), streams: ribbonsM(tile.streams, 16, 0) };
  tileCache.set(tile.key, out);
  return out;
}
