import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { Vibration } from 'react-native';
import { genDay, importWorkout, initialState, liveFightBug, liveModeOf, liveTapYarn, liveTick, startDay } from '../game';
import type { BattleResult, DayWorld, GameState, LatLng, RunReport, Workout } from '../game';
import { metersBetween } from '../game/geo';
import type { Fix, LocationSource, Stop } from '../services/liveLocation';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const realDay = () => Math.floor((Date.now() + KST_OFFSET_MS) / 86_400_000);

/** 실시간 탐험의 현재 상태. 저장하지 않는다. */
export type Live = { on: boolean; me: LatLng | null; speedKmh: number; sessionKm: number; note: string };
const liveOff: Live = { on: false, me: null, speedKmh: 0, sessionKm: 0, note: '' };
let stopLive: Stop | null = null;
let lastFixAt = 0;

type Store = {
  live: Live;
  liveStart: (source: LocationSource) => Promise<void>;
  liveStop: (note?: string) => void;
  liveTap: (yarnId: string) => void;
  liveFight: () => BattleResult | null;
  game: GameState;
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

let worldCache: DayWorld | null = null;

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      game: initialState(realDay(), Math.random),
      devOffset: 0,
      today: () => realDay() + get().devOffset,
      world: () => {
        const day = get().game.day;
        if (!worldCache || worldCache.day !== day) worldCache = genDay(day);
        return worldCache;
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
        set({ game: initialState(realDay(), Math.random), devOffset: 0 });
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
          if (events.length > 0) Vibration.vibrate();
          set({ game: state, live: { ...live, me: f.pos, speedKmh, sessionKm } });
        };
        stopLive = await source.start(onFix, (message) => get().liveStop(message));
      },
      liveStop: (note = '') => {
        stopLive?.();
        stopLive = null;
        set((s) => ({ live: { ...liveOff, note, sessionKm: note ? s.live.sessionKm : 0 } }));
      },
      liveTap: (yarnId) => {
        const { live, game } = get();
        if (live.me) set({ game: liveTapYarn(game, get().world(), live.me, yarnId) });
      },
      liveFight: () => {
        const { live, game } = get();
        if (!live.me) return null;
        const { state, result } = liveFightBug(game, get().world(), live.me);
        set({ game: state });
        return result;
      },
    }),
    {
      name: 'tribe-race-v0',
      // 저장 모양이 바뀌면 숫자를 올린다. 그레이박스 단계에서는 옛 저장을 버리고 새로 시작한다.
      version: 2,
      migrate: () => ({ game: initialState(realDay(), Math.random), devOffset: 0 }),
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ game: s.game, devOffset: s.devOffset }),
      onRehydrateStorage: () => (state) => state?.sync(),
    },
  ),
);
