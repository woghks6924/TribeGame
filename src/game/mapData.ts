import seongsu from '../../assets/map/seongsu.json';
import { toXY } from './geo';
import type { LatLng } from './types';

/**
 * 오픈스트리트맵에서 구운 지형 타일(scripts/osm/bake.mjs 결과).
 * 데이터가 있는 곳은 이걸 쓰고, 없는 곳은 world.ts 의 손으로 찍은 근사 지형을 쓴다.
 * 좌표는 MAP_ORIGIN에서 동쪽·북쪽으로 몇 m인 정수다.
 *
 * 타일은 두 곳에서 들어온다.
 *   1. 앱에 묶인 지역 파일(assets/map/*.json). 지금은 성수 하나. 서버 없이도 돌아가게 하는 기본값이다.
 *   2. 서버(Supabase)에서 내 주변 것만 받은 타일. src/services/tileSource.ts 가 받아서 addTile 로 넣는다.
 * 타일이 늘 때마다 tilesVersion 이 오른다. 날짜별 실 배치는 이 값이 바뀌면 다시 계산한다.
 */
export type TileZone = 'o' | 'b' | 'p' | 'g' | 't' | 'w';
export type ShapeKind = 'water' | 'park' | 'forest' | 'track' | 'pitch';
export type XY = number[];
export type MapTile = {
  key: string;
  tx: number;
  ty: number;
  /** 50m 격자 10×10. 남서쪽부터 동쪽으로, 한 줄씩 북쪽으로. o 도심, b 물가, p 공원, g 산·숲, t 트랙, w 물 위 */
  zones: string;
  paths: XY[][];
  streams: XY[][];
  shapes: { k: ShapeKind; r: XY[] }[];
};
type Region = { origin: LatLng; tileM: number; cellM: number; name: string; tiles: Record<string, Omit<MapTile, 'key' | 'tx' | 'ty'>> };

export const MAP_ORIGIN: LatLng = { lat: 37.535, lng: 127.02 };
export const TILE_M = 500;
export const CELL_M = 50;
const CELLS = TILE_M / CELL_M;
const M_PER_DEG_LAT = 111_320;
const M_PER_DEG_LNG = M_PER_DEG_LAT * Math.cos((MAP_ORIGIN.lat * Math.PI) / 180);

const TILES = new Map<string, MapTile>();
let version = 0;
export const tilesVersion = () => version;
type TileBody = Omit<MapTile, 'key' | 'tx' | 'ty'>;

/** 타일 하나를 넣는다. 같은 칸이 이미 있으면 바꾼다. */
export function addTile(key: string, body: TileBody): void {
  const [tx, ty] = key.split('_').map(Number);
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || typeof body?.zones !== 'string' || body.zones.length !== CELLS * CELLS) return;
  TILES.set(key, { key, tx, ty, ...body });
  version++;
}
export const hasTile = (key: string) => TILES.has(key);

function register(region: Region) {
  if (region.origin.lat !== MAP_ORIGIN.lat || region.origin.lng !== MAP_ORIGIN.lng || region.tileM !== TILE_M || region.cellM !== CELL_M) {
    throw new Error(`지형 데이터 ${region.name}의 기준점이나 칸 크기가 앱과 다릅니다. 다시 구워야 합니다.`);
  }
  for (const [key, t] of Object.entries(region.tiles)) addTile(key, t);
}
register(seongsu as unknown as Region);

export const metersOf = (p: LatLng): [number, number] => {
  const q = toXY(p, MAP_ORIGIN);
  return [q.x, q.y];
};
export const latLngOf = (x: number, y: number): LatLng => ({ lat: MAP_ORIGIN.lat + y / M_PER_DEG_LAT, lng: MAP_ORIGIN.lng + x / M_PER_DEG_LNG });

export const allTiles = (): MapTile[] => [...TILES.values()].sort((a, b) => a.tx - b.tx || a.ty - b.ty);
export function tileAt(p: LatLng): MapTile | undefined {
  const [x, y] = metersOf(p);
  return TILES.get(`${Math.floor(x / TILE_M)}_${Math.floor(y / TILE_M)}`);
}
export function mapZoneAt(p: LatLng): TileZone | undefined {
  const [x, y] = metersOf(p);
  const t = TILES.get(`${Math.floor(x / TILE_M)}_${Math.floor(y / TILE_M)}`);
  if (!t) return undefined;
  const i = Math.min(CELLS - 1, Math.floor((x - t.tx * TILE_M) / CELL_M));
  const j = Math.min(CELLS - 1, Math.floor((y - t.ty * TILE_M) / CELL_M));
  return t.zones[j * CELLS + i] as TileZone;
}
/** p 주변 radiusM 안에 걸치는 칸의 열쇠들 (타일이 있든 없든) */
export function keysNear(p: LatLng, radiusM: number): string[] {
  const [x, y] = metersOf(p);
  const out: string[] = [];
  for (let tx = Math.floor((x - radiusM) / TILE_M); tx <= Math.floor((x + radiusM) / TILE_M); tx++) {
    for (let ty = Math.floor((y - radiusM) / TILE_M); ty <= Math.floor((y + radiusM) / TILE_M); ty++) out.push(`${tx}_${ty}`);
  }
  return out;
}
export function tilesNear(p: LatLng, radiusM: number): MapTile[] {
  const [x, y] = metersOf(p);
  const out: MapTile[] = [];
  for (let tx = Math.floor((x - radiusM) / TILE_M); tx <= Math.floor((x + radiusM) / TILE_M); tx++) {
    for (let ty = Math.floor((y - radiusM) / TILE_M); ty <= Math.floor((y + radiusM) / TILE_M); ty++) {
      const t = TILES.get(`${tx}_${ty}`);
      if (t) out.push(t);
    }
  }
  return out;
}
/** 타일 길 가운데 p에서 가장 가까운 것까지의 거리(m) */
export function distToTilePathsM(p: LatLng, tile: MapTile): number {
  const [x, y] = metersOf(p);
  let best = Infinity;
  for (const line of tile.paths) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), y - (ay + dy * t)));
    }
  }
  return best;
}
/** 타일 길을 위경도 선으로 */
export const tilePathsLatLng = (tile: MapTile): LatLng[][] => tile.paths.map((l) => l.map(([x, y]) => latLngOf(x, y)));
