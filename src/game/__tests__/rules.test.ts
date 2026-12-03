import { describe, expect, it } from 'vitest';
import { CONFIG, SAMPLE_RUNS, cheer, completeWalk, creditOf, exchangeWhite, genDay, importWorkout, initialState, knitPet, seeded, setPin, simulateBattle, startDay, teamScore, tierOf } from '..';
import { lineLengthM } from '../geo';
import type { Monster, Workout } from '../types';

const run = (i: number, id = `r${i}`): Workout => ({ id, kind: 'run', indoor: false, label: SAMPLE_RUNS[i].label, distanceKm: SAMPLE_RUNS[i].km, durationMin: SAMPLE_RUNS[i].km * 6, route: SAMPLE_RUNS[i].route });
const treadmill: Workout = { id: 't', kind: 'run', indoor: true, label: '트레드밀', distanceKm: 5, durationMin: 30 };
const gym: Workout = { id: 'g', kind: 'other', indoor: true, label: '헬스', distanceKm: 0, durationMin: 40 };
const mon = (hp: number): Monster => ({ id: 'm', name: 'm', pos: { lat: 0, lng: 0 }, hp, maxHp: hp, hidden: false, daysLeft: 1 });

describe('실 지도', () => {
  it('같은 날짜는 같은 지도', () => {
    expect(genDay(100)).toEqual(genDay(100));
    expect(genDay(100).yarns).not.toEqual(genDay(101).yarns);
  });
  it('샘플 코스를 뛰면 대부분의 날에 실을 줍는다', () => {
    let daysWithYarn = 0;
    for (let d = 1; d <= 30; d++) {
      const s = initialState(d, seeded(d));
      const got = SAMPLE_RUNS.map((_, i) => Object.values(importWorkout(s, genDay(d), run(i)).report!.yarn).reduce((a, b) => a + (b ?? 0), 0));
      if (Math.max(...got) >= 3) daysWithYarn++;
    }
    expect(daysWithYarn).toBeGreaterThanOrEqual(27);
  });
  it('샘플 경로 길이가 표시 거리와 크게 어긋나지 않는다', () => {
    for (const r of SAMPLE_RUNS) expect(Math.abs(lineLengthM(r.route) / 1000 - r.km)).toBeLessThan(r.km * 0.45);
  });
});

describe('운동 3단 인정', () => {
  it('종류를 나눈다', () => {
    expect(tierOf(run(0))).toBe('outdoor');
    expect(tierOf(treadmill)).toBe('indoor');
    expect(tierOf(gym)).toBe('other');
  });
  it('트레드밀은 거리만큼 인정하고 흰 실을 준다', () => {
    expect(creditOf(treadmill)).toMatchObject({ xp: 50, hits: 5, white: 2 });
  });
  it('다른 운동은 시간으로만 환산한다', () => {
    expect(creditOf(gym)).toMatchObject({ xp: 16, hits: 4, white: 1 });
  });
  it('실내 운동은 색 실을 못 얻고 지도에 남지 않는다', () => {
    const s = initialState(5, seeded(1));
    const { state, report } = importWorkout(s, genDay(5), treadmill);
    expect(Object.keys(report!.yarn)).toEqual(['white']);
    expect(state.knitRoutes).toHaveLength(0);
    expect(state.week.ours[0]).toMatchObject({ km: 5, workouts: 1 });
  });
  it('같은 기록은 두 번 반영되지 않는다', () => {
    const s = initialState(5, seeded(1));
    const once = importWorkout(s, genDay(5), treadmill).state;
    expect(importWorkout(once, genDay(5), treadmill).report).toBeNull();
  });
  it('실내 운동은 히든 몬스터에게 원격 지원 타격을 넣는다', () => {
    const s = initialState(5, seeded(1));
    s.hidden = { ...mon(14), hidden: true, daysLeft: 3 };
    const { state, report } = importWorkout(s, genDay(5), gym);
    expect(report!.support).toEqual({ dmg: 4, killed: false });
    expect(state.hidden!.hp).toBe(10);
  });
});

describe('전투', () => {
  it('5km면 좀벌레를 잡는다', () => {
    expect(simulateBattle(mon(CONFIG.battle.bugHp), 5, 1, null, 0).win).toBe(true);
  });
  it('히든은 한 번에 못 잡고 체력이 남는다', () => {
    const r = simulateBattle(mon(14), 5, 1, null, 0);
    expect(r.win).toBe(false);
    expect(r.hpLeft).toBe(9);
  });
  it('연속으로 뛰면 반격을 막아 더 오래 싸운다', () => {
    const cold = simulateBattle(mon(99), 10, 1, null, 0);
    const warm = simulateBattle(mon(99), 10, 1, null, 6);
    expect(cold.reason).toBe('기력이 다했습니다');
    expect(warm.steps.filter((s) => s.t === 'hit').length).toBeGreaterThan(cold.steps.filter((s) => s.t === 'hit').length);
  });
});

describe('하루·주간 흐름', () => {
  it('쉬면 연속 기록이 끊긴다', () => {
    let s = initialState(10, seeded(3));
    s = importWorkout(s, genDay(10), run(0)).state;
    s = startDay(s, 11, seeded(4));
    expect(s.avatar.streak).toBe(1);
    s = startDay(s, 12, seeded(5));
    expect(s.avatar.streak).toBe(0);
  });
  it('주가 바뀌면 대항전을 정산하고 주제가 바뀐다', () => {
    let s = initialState(14, seeded(3));
    const theme = s.week.theme;
    s = startDay(s, 21, seeded(9));
    expect(s.wins + s.losses).toBe(1);
    expect(s.week.theme).not.toBe(theme);
    expect(s.history).toHaveLength(1);
  });
  it('인당 평균이라 인원이 많다고 유리하지 않다', () => {
    const m = (km: number) => ({ name: '', km, minutes: 0, workouts: 0, areas: [] });
    expect(teamScore([m(10), m(10)], 'dist')).toBe(teamScore([m(10), m(10), m(10), m(10)], 'dist'));
  });
});

describe('펫·퀘스트', () => {
  it('시작 실로 시바를 뜬다', () => {
    const s = knitPet(initialState(1, seeded(1)), 'shiba');
    expect(s.pets).toEqual([{ type: 'shiba', lv: 1 }]);
    expect(s.yarn).toMatchObject({ orange: 0, pink: 0 });
  });
  it('흰 실은 금실로 못 바꾼다', () => {
    const s = initialState(1, seeded(1));
    s.yarn.white = 4;
    expect(exchangeWhite(s, 'gold')).toBe(s);
    expect(exchangeWhite(s, 'blue').yarn).toMatchObject({ white: 2, blue: 1 });
  });
  it('걸음 수 퀘스트는 하루 한 번', () => {
    let s = initialState(1, seeded(1));
    expect(completeWalk(s, 2000)).toBe(s);
    s = completeWalk(s, 4000);
    expect(s.yarn.white).toBe(1);
    expect(completeWalk(s, 9000)).toBe(s);
  });
  it('찜한 곳을 실제로 뛰면 실을 하나 더 받는다', () => {
    let s = setPin(initialState(7, seeded(1)), 'namsan');
    const { state, report } = importWorkout(s, genDay(7), run(1));
    expect(report!.pinBonus).toBe('green');
    expect(state.quests.pinDone).toBe(true);
    s = cheer(state, '지호');
    expect(s.quests.cheered).toBe(true);
  });
});
