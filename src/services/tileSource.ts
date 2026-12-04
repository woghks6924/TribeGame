import AsyncStorage from '@react-native-async-storage/async-storage';
import { addTile, hasTile, keysNear } from '../game';
import type { LatLng } from '../game';

/**
 * 지형 타일을 서버(Supabase Storage)에서 내 주변 것만 받아 기기에 저장해 두고 쓴다.
 * 주소는 EXPO_PUBLIC_TILE_BASE_URL (.env.local). 없으면 아무것도 하지 않고 앱에 묶인 성수 타일만 쓴다.
 *
 * 서버 구조 (scripts/osm/upload.mjs 가 올린 그대로)
 *   <BASE>/index.json     { updated, keys: ["3_1", ...] }  있는 타일 목록
 *   <BASE>/<x>_<y>.json   타일 하나
 * 기기 저장 열쇠에 index.updated 를 넣어서, 다시 구워 올리면 옛 타일을 쓰지 않는다.
 */
const BASE = (process.env.EXPO_PUBLIC_TILE_BASE_URL ?? '').replace(/\/$/, '');
/** 내 위치에서 이만큼 안의 타일을 미리 받는다. 3D 화면이 보는 범위(약 800m)보다 조금 넓게. */
const AHEAD_M = 1000;

type Index = { updated: string; keys: Set<string> };
let index: Index | null = null;
let indexLoading: Promise<Index | null> | null = null;
const inflight = new Set<string>();
const missing = new Set<string>();

async function loadIndex(): Promise<Index | null> {
  if (index) return index;
  indexLoading ??= (async () => {
    // 먼저 기기에 저장된 목록을 쓰고, 네트워크에서 새 목록을 받으면 바꾼다.
    let cached: Index | null = null;
    try {
      const raw = await AsyncStorage.getItem('tiles:index');
      if (raw) {
        const j = JSON.parse(raw);
        cached = { updated: j.updated, keys: new Set(j.keys) };
      }
    } catch {}
    try {
      const res = await fetch(`${BASE}/index.json`);
      if (res.ok) {
        const j = await res.json();
        await AsyncStorage.setItem('tiles:index', JSON.stringify({ updated: j.updated, keys: j.keys })).catch(() => {});
        return { updated: j.updated, keys: new Set<string>(j.keys) };
      }
    } catch {}
    return cached;
  })();
  index = await indexLoading;
  indexLoading = null;
  return index;
}

async function loadTile(key: string, updated: string): Promise<boolean> {
  const storeKey = `tile:${updated}:${key}`;
  try {
    const raw = await AsyncStorage.getItem(storeKey);
    if (raw) {
      addTile(key, JSON.parse(raw));
      return true;
    }
  } catch {}
  try {
    const res = await fetch(`${BASE}/${key}.json`);
    if (!res.ok) return false;
    const text = await res.text();
    addTile(key, JSON.parse(text));
    await AsyncStorage.setItem(storeKey, text).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/**
 * p 주변 타일 가운데 아직 없는 것을 받는다. 새로 넣은 게 있으면 true.
 * 자주 불러도 된다(이미 있거나 받는 중이면 바로 끝난다).
 */
export async function ensureTilesAround(p: LatLng): Promise<boolean> {
  if (!BASE) return false;
  const idx = await loadIndex();
  if (!idx) return false;
  const want = keysNear(p, AHEAD_M).filter((k) => idx.keys.has(k) && !hasTile(k) && !inflight.has(k) && !missing.has(k));
  if (want.length === 0) return false;
  want.forEach((k) => inflight.add(k));
  const results = await Promise.all(want.map((k) => loadTile(k, idx.updated)));
  want.forEach((k, i) => {
    inflight.delete(k);
    if (!results[i]) missing.add(k);
  });
  return results.some(Boolean);
}
