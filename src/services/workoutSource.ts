import { SAMPLE_RUNS } from '../game';
import type { Workout } from '../game';

/**
 * 운동 기록이 들어오는 문. 화면과 게임 규칙은 이 인터페이스만 안다.
 * 건강 앱 연동은 docs/HEALTHKIT.md 를 보고 같은 인터페이스로 구현한다.
 */
export interface WorkoutSource {
  /** 그날(KST 기준 일 번호) 끝난 운동 목록 */
  listForDay(day: number): Promise<Workout[]>;
}

/** 개발용 가짜 출처. 샘플 코스와 실내 운동을 '오늘 한 운동'처럼 내준다. */
export const mockWorkoutSource: WorkoutSource = {
  async listForDay(day) {
    const runs: Workout[] = SAMPLE_RUNS.map((r, i) => ({ id: `${day}-run-${i}`, kind: 'run', indoor: false, label: r.label, distanceKm: r.km, durationMin: r.km * 6, route: r.route, kcal: Math.round(r.km * 62), avgHr: 148 + (i % 4) * 5, cadence: 168 + (i % 3) * 4, climbM: [12, 96, 8, 6, 34, 21][i] ?? 10, startMin: 6 * 60 + 30 + i * 7 }));
    return [
      ...runs,
      { id: `${day}-treadmill`, kind: 'run', indoor: true, label: '트레드밀', distanceKm: 5, durationMin: 30, kcal: 310, avgHr: 152, cadence: 170, startMin: 20 * 60 },
      { id: `${day}-gym`, kind: 'other', indoor: true, label: '헬스', distanceKm: 0, durationMin: 40, kcal: 260, avgHr: 121, startMin: 19 * 60 + 10 },
    ];
  },
};

export interface StepsSource {
  stepsForDay(day: number): Promise<number>;
}
/** 개발용 가짜 걸음 수. 날짜마다 2,000~9,000보 사이로 정해진다. */
export const mockStepsSource: StepsSource = {
  async stepsForDay(day) {
    return 2000 + ((day * 7919) % 7001);
  },
};

export const workoutSource: WorkoutSource = mockWorkoutSource;
export const stepsSource: StepsSource = mockStepsSource;
