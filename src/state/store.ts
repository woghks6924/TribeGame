import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { Vibration } from 'react-native';
import { CONFIG, genDay, tilesVersion, importWorkout, initialState, liveFightBug, liveModeOf, liveTapYarn, liveTick, startDay, visitShelter, freshRoom } from '../game';
import type { BattleResult, DayWorld, GameState, LatLng, RunReport, Workout } from '../game';
import { metersBetween, toXY } from '../game/geo';
import type { Fix, LocationSource, Stop } from '../services/liveLocation';
import { ensureTilesAround } from '../services/tileSource';
import type { AvatarSkin } from '../assets-spec/spec';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const realDay = () => Math.floor((Date.now() + KST_OFFSET_MS) / 86_400_000);

/** 실시간 탐험의 현재 상태. 저장하지 않는다. */
/** heading: 진행 방향(라디안). 0이 북쪽, 시계 방향으로 커진다. */
export type Live = { on: boolean; me: LatLng | null; speedKmh: number; sessionKm: number; heading: number; note: string };
const liveOff: Live = { on: false, me: null, speedKmh: 0, sessionKm: 0, heading: 0, note: '' };
let stopLive: Stop | null = null;
let lastFixAt = 0;

type Store = {
  /** 지형 타일이 새로 들어올 때마다 오른다. 화면은 이걸 구독해서 다시 그린다. */
  mapVersion: number;
  /** p 주변 지형 타일을 서버에서 받는다(없으면 아무것도 안 함). */
  loadTilesAround: (p: LatLng) => void;
  live: Live;
  liveStart: (source: LocationSource) => Promise<void>;
  liveStop: (note?: string) => void;
  liveTap: (yarnId: string) => void;
  liveFight: () => BattleResult | null;
  liveShelter: (id: string) => void;
  game: GameState;
  /** 고른 아바타 모양. 능력과는 상관없어서 게임 상태 밖에 둔다. */
  skin: AvatarSkin;
  setSkin: (skin: AvatarSkin) => void;
  /** 첫 실행 안내를 끝냈는가 */
  introDone: boolean;
  finishIntro: () => void;
  /** 개발용: '다음 날로' 버튼이 날짜를 앞으로 민다. */
  devOffset: number;
  today: () => number;
  world: () => DayWorld;
  /** 앱을 열거나 앞으로 가져올 때 부른다. */
  sync: () => void;
  act: (fn: (g: GameState) => GameState) => void;
  importWorkout: (w: Workout) => RunReport | null;
  devNextDay: () => void;
  reset: () => void;
};

let worldCache: { day: number; version: number; world: DayWorld } | null = null;

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      game: initialState(realDay(), Math.random),
      skin: 'base',
      setSkin: (skin) => set({ skin }),
      introDone: false,
      finishIntro: () => set({ introDone: true }),
      devOffset: 0,
      today: () => realDay() + get().devOffset,
      world: () => {
        const day = get().game.day;
        const version = tilesVersion();
        if (!worldCache || worldCache.day !== day || worldCache.version !== version) worldCache = { day, version, world: genDay(day) };
        return worldCache.world;
      },
      mapVersion: 0,
      loadTilesAround: (p) => {
        ensureTilesAround(p).then((added) => {
          if (added) set({ mapVersion: tilesVersion() });
        });
      },
      sync: () => set((s) => ({ game: startDay(s.game, realDay() + s.devOffset, Math.random) })),
      act: (fn) => set((s) => ({ game: fn(s.game) })),
      importWorkout: (w) => {
        const { state, report } = importWorkout(get().game, get().world(), w);
        set({ game: state });
        return report;
      },
      devNextDay: () => {
        set((s) => ({ devOffset: s.devOffset + 1 }));
        get().sync();
      },
      reset: () => {
        get().liveStop();
        set({ game: initialState(realDay(), Math.random), devOffset: 0, introDone: false });
      },
      live: liveOff,
      liveStart: async (source) => {
        get().liveStop();
        lastFixAt = 0;
        set({ live: { ...liveOff, on: true } });
        const onFix = (f: Fix) => {
          const { live, game } = get();
          if (!live.on) return;
          const now = Date.now();
          const stepM = live.me ? metersBetween(live.me, f.pos) : 0;
          // 기기가 속도를 안 주면 직전 위치와의 거리·시간으로 계산한다.
          const speedKmh = f.speedKmh ?? (lastFixAt && now > lastFixAt ? (stepM / ((now - lastFixAt) / 1000)) * 3.6 : 0);
          lastFixAt = now;
          const sessionKm = liveModeOf(speedKmh) === 'paused' ? live.sessionKm : live.sessionKm + stepM / 1000;
          const { state, events } = liveTick(game, get().world(), f.pos, speedKmh, sessionKm);
          if (events.some((e) => e.t !== 'lint' || e.white > 0)) Vibration.vibrate();
          const d = live.me && stepM > 1 ? toXY(f.pos, live.me) : null;
          const heading = d ? Math.atan2(d.x, d.y) : live.heading;
          set({ game: state, live: { ...live, me: f.pos, speedKmh, sessionKm, heading } });
          get().loadTilesAround(f.pos);
        };
        stopLive = await source.start(onFix, (message) => get().liveStop(message));
      },
      liveStop: (note = '') => {
        stopLive?.();
        stopLive = null;
        // 끝낸 자리는 남겨 둔다. 3D 화면이 마지막 위치를 계속 보여준다.
        set((s) => ({ live: { ...liveOff, note, me: s.live.me, heading: s.live.heading } }));
      },
      liveTap: (yarnId) => {
        const { live, game } = get();
        if (!live.on || !live.me) return;
        const next = liveTapYarn(game, get().world(), live.me, yarnId);
        if (next !== game) return set({ game: next });
        // 못 주운 이유를 알려준다.
        const y = get().world().yarns.find((v) => v.id === yarnId);
        const why = !y ? '' : y.color === 'gold' || y.color === 'silver' ? '금실과 은실은 달려야 주울 수 있습니다.' : game.today.walkPicks >= CONFIG.live.walkCap ? '오늘 산책 줍기를 다 썼습니다. 달리면 제한 없이 줍습니다.' : `더 가까이 가야 합니다(${CONFIG.live.tapRadiusM}m 안).`;
        if (why) set({ game: { ...game, feed: why } });
      },
      liveShelter: (id) => {
        const { live, game } = get();
        if (!live.on || !live.me) return set({ game: { ...game, feed: '탐험을 시작해야 쉼터에 들를 수 있습니다.' } });
        set({ game: visitShelter(game, live.me, id) });
      },
      liveFight: () => {
        const { live, game } = get();
        if (!live.on || !live.me) return null;
        const { state, result } = liveFightBug(game, get().world(), live.me);
        set({ game: result ? state : { ...game, feed: game.storedHits > 0 ? '좀벌레에게 더 가까이 가야 합니다.' : '쌓아둔 타수가 없습니다. 운동 기록을 반영하면 쌓입니다.' } });
        return result;
      },
    }),
    {
      name: 'tribe-race-v0',
      // 저장 모양이 바뀌면 숫자를 올린다. 그레이박스 단계에서는 옛 저장을 버리고 새로 시작한다.
      version: 7,
      // 4~6 → 7: 새 칸만 더한다(진행은 그대로). 그보다 옛 저장은 버리고 새로 시작한다.
      migrate: (old, from) => {
        const o = old as { game?: GameState; devOffset?: number; skin?: AvatarSkin } | undefined;
        if (from >= 4 && from <= 6 && o?.game) {
          const g = o.game;
          return {
            ...o,
            game: { ...freshRoom(), ...g, energy: g.energy ?? CONFIG.mini.startEnergy, mini: g.mini ?? { stage: 1 }, today: { ...g.today, shelters: g.today.shelters ?? [] }, dex: { ...g.dex, kinds: g.dex.kinds ?? [] } },
          };
        }
        return { game: initialState(realDay(), Math.random), devOffset: 0 };
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ game: s.game, devOffset: s.devOffset, skin: s.skin, introDone: s.introDone }),
      onRehydrateStorage: () => (state) => state?.sync(),
    },
  ),
);
