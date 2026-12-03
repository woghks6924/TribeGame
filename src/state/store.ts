import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { genDay, importWorkout, initialState, startDay } from '../game';
import type { DayWorld, GameState, RunReport, Workout } from '../game';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const realDay = () => Math.floor((Date.now() + KST_OFFSET_MS) / 86_400_000);

type Store = {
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
      reset: () => set({ game: initialState(realDay(), Math.random), devOffset: 0 }),
    }),
    {
      name: 'tribe-race-v0',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ game: s.game, devOffset: s.devOffset }),
      onRehydrateStorage: () => (state) => state?.sync(),
    },
  ),
);
