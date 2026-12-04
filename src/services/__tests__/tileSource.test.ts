import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => store.get(k) ?? null,
    setItem: async (k: string, v: string) => void store.set(k, v),
  },
}));

const tile = (paths: number[][][]) => JSON.stringify({ zones: 'p'.repeat(100), paths, streams: [], shapes: [] });

describe('tileSource', () => {
  beforeEach(() => {
    vi.resetModules();
    store.clear();
    process.env.EXPO_PUBLIC_TILE_BASE_URL = 'https://tiles.test/seoul/v1/';
  });

  it('목록에 있는 주변 타일만 받고, 기기에 저장해 두었다가 다시 쓴다', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      if (url.endsWith('/index.json')) return new Response(JSON.stringify({ updated: 'u1', keys: ['-40_-20', '-41_-20'] }));
      if (url.endsWith('/-40_-20.json')) return new Response(tile([[[-19900, -9900], [-19600, -9600]]]));
      return new Response('nope', { status: 404 });
    });
    const { ensureTilesAround } = await import('../tileSource');
    const game = await import('../../game');
    // 서울 중심에서 서쪽 20km, 남쪽 10km 근처
    const p = game.latLngOf(-19750, -9750);
    expect(game.hasTile('-40_-20')).toBe(false);
    expect(await ensureTilesAround(p)).toBe(true);
    expect(game.hasTile('-40_-20')).toBe(true);
    expect(game.mapZoneAt(p)).toBe('p');
    // 목록에 있는 두 칸만 요청했다(목록 1번 + 타일 2번). 404 난 칸은 다시 요청하지 않는다.
    expect(calls).toHaveLength(3);
    expect(await ensureTilesAround(p)).toBe(false);
    expect(calls).toHaveLength(3);
    expect(store.get('tile:u1:-40_-20')).toBeTruthy();
  });

  it('기기에 저장된 타일은 네트워크 없이 쓴다', async () => {
    store.set('tiles:index', JSON.stringify({ updated: 'u2', keys: ['-50_-20'] }));
    store.set('tile:u2:-50_-20', tile([]));
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    const { ensureTilesAround } = await import('../tileSource');
    const game = await import('../../game');
    expect(await ensureTilesAround(game.latLngOf(-24750, -9750))).toBe(true);
    expect(game.hasTile('-50_-20')).toBe(true);
  });

  it('주소가 없으면 아무것도 하지 않는다', async () => {
    process.env.EXPO_PUBLIC_TILE_BASE_URL = '';
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { ensureTilesAround } = await import('../tileSource');
    expect(await ensureTilesAround({ lat: 37.5, lng: 127 })).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
