import { describe, expect, it } from 'vitest';
import { CONFIG, FURNITURE, GACHA, SHOES, drawGacha, gachaFree, placeFurniture, wearShoe, sheltersAround, visitShelter, endlessFinish, endlessGap, endlessLint, endlessSpeed, applyGate, miniFinish, miniRun, miniStage, miniStart, miniStartCount, miniWin, openDailyBox, questStars, SAMPLE_RUNS, addTile, hasTile, tilesVersion, allTiles, isWater, mapZoneAt, zoneOf, lintAround, liveFightBug, liveModeOf, liveTapYarn, liveTick, cheer, completeWalk, creditOf, exchangeWhite, genDay, importWorkout, initialState, knitPet, seeded, setPin, simulateBattle, startDay, teamScore, tierOf } from '..';
import type { MiniStage } from '..';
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

describe('실시간 탐험', () => {
  const day = 42;
  const world = genDay(day);
  const color = world.yarns.find((y) => y.color !== 'gold' && y.color !== 'silver')!;
  const gold = world.yarns.find((y) => y.color === 'gold');

  it('속도로 걷기·달리기·멈춤을 나눈다', () => {
    expect([liveModeOf(4), liveModeOf(9), liveModeOf(40)]).toEqual(['walk', 'run', 'paused']);
  });
  it('달리는 속도에서는 범위 안의 실을 자동으로 줍고, 같은 실을 두 번 줍지 않는다', () => {
    const s = initialState(day, seeded(1));
    const a = liveTick(s, world, color.pos, 9, 1);
    expect(a.events.some((e) => e.t === 'yarn')).toBe(true);
    expect(a.state.today.collected).toContain(color.id);
    expect(liveTick(a.state, world, color.pos, 9, 1).events.filter((e) => e.t === 'yarn')).toHaveLength(0);
  });
  it('걷는 속도에서는 자동으로 줍지 않고, 차 속도에서는 아무 일도 없다', () => {
    const s = initialState(day, seeded(1));
    expect(liveTick(s, world, color.pos, 4, 0).events.some((e) => e.t === 'yarn')).toBe(false);
    expect(liveTick(s, world, color.pos, 40, 0).state).toBe(s);
  });
  it('걸으면서 탭으로 줍되 하루 제한이 있고 금실은 못 줍는다', () => {
    let s = initialState(day, seeded(1));
    s = liveTapYarn(s, world, color.pos, color.id);
    expect(s.today.walkPicks).toBe(1);
    if (gold) expect(liveTapYarn(s, world, gold.pos, gold.id)).toBe(s);
    s.today.walkPicks = CONFIG.live.walkCap;
    const other = world.yarns.find((y) => y.id !== color.id && y.color !== 'gold' && y.color !== 'silver')!;
    expect(liveTapYarn(s, world, other.pos, other.id)).toBe(s);
  });
  it('걸으면서 좀벌레와 싸우려면 쌓아둔 타수가 있어야 한다', () => {
    const s = initialState(day, seeded(1));
    expect(liveFightBug(s, world, world.bug.pos).result).toBeNull();
    const charged = importWorkout(s, world, treadmill).state;
    expect(charged.storedHits).toBe(5);
    const { state, result } = liveFightBug(charged, world, world.bug.pos);
    expect(result!.win).toBe(true);
    expect(state.storedHits).toBe(1);
    expect(state.today.bugDone).toBe(true);
  });
  it('걷다가 히든 근처에 가면 위치만 알아내고, 달리면 싸운다', () => {
    const s = initialState(day, seeded(1));
    s.hidden = { ...mon(14), id: 'h', hidden: true, daysLeft: 3 };
    const walked = liveTick(s, world, s.hidden.pos, 4, 0);
    expect(walked.events.filter((e) => e.t !== 'lint')).toEqual([{ t: 'reveal' }]);
    expect(walked.state.hidden!.hp).toBe(14);
    const ran = liveTick(walked.state, world, s.hidden.pos, 9, 5);
    expect(ran.events.some((e) => e.t === 'battle')).toBe(true);
    expect(ran.state.hidden!.hp).toBe(9);
    expect(liveTick(ran.state, world, s.hidden.pos, 9, 6).events.filter((e) => e.t === 'battle')).toHaveLength(0);
  });
});

describe('실밥', () => {
  const day = 42;
  const spot = { lat: 37.57, lng: 126.985 };
  it('같은 날 같은 자리에는 같은 실밥이 있고, 강물 위에는 없다', () => {
    expect(lintAround(day, spot, 300)).toEqual(lintAround(day, spot, 300));
    expect(lintAround(day, spot, 300).length).toBeGreaterThan(10);
    expect(lintAround(day, { lat: 37.512, lng: 126.995 }, 100)).toHaveLength(0);
  });
  it('걸어서 지나가면 붙고, 5개가 모이면 흰 실이 된다', () => {
    let s = initialState(day, seeded(1));
    for (const f of lintAround(day, spot, 400).slice(0, 12)) s = liveTick(s, genDay(day), f.pos, 4, 0).state;
    expect(s.today.lint).toBeGreaterThanOrEqual(10);
    expect(s.yarn.white).toBe(Math.floor(s.today.lint / CONFIG.lint.perWhite));
    expect(s.lint).toBe(s.today.lint % CONFIG.lint.perWhite);
  });
});

describe('구운 지형 (성수)', () => {
  const forest = { lat: 37.5436, lng: 127.0396 };
  const river = { lat: 37.5365, lng: 127.035 };
  const banpo = { lat: 37.51, lng: 126.995 };
  it('데이터가 있는 곳은 지형을 따르고, 없는 곳은 근사 지형으로 돌아간다', () => {
    expect(allTiles().length).toBeGreaterThan(20);
    expect(mapZoneAt(forest)).toBe('g');
    expect(zoneOf(forest)).toBe('green');
    expect(isWater(river)).toBe(true);
    expect(mapZoneAt(banpo)).toBeUndefined();
    expect(zoneOf(banpo)).toBe('blue');
  });
  it('길을 따라 실이 놓이고, 물 위에는 없다', () => {
    const tileYarns = genDay(42).yarns.filter((y) => y.id.includes('-t'));
    expect(tileYarns.length).toBeGreaterThan(80);
    expect(tileYarns.filter((y) => isWater(y.pos))).toHaveLength(0);
    expect(new Set(tileYarns.map((y) => y.color)).size).toBeGreaterThanOrEqual(4);
  });
  it('실밥도 물 위에는 없다', () => {
    expect(lintAround(42, river, 200).filter((f) => isWater(f.pos))).toHaveLength(0);
  });
});

describe('타일 추가', () => {
  it('새 타일이 들어와도 기존 타일의 실 ID와 위치는 그대로다', () => {
    const before = genDay(77).yarns.filter((y) => y.id.includes('-t'));
    const v = tilesVersion();
    // 성수에서 멀리 떨어진 빈 칸(동쪽 40km)에 길 하나짜리 타일을 넣는다.
    addTile('80_0', { zones: 'o'.repeat(100), paths: [[[40000, 0], [40500, 500]]], streams: [], shapes: [] });
    expect(hasTile('80_0')).toBe(true);
    expect(tilesVersion()).toBeGreaterThan(v);
    const after = genDay(77).yarns.filter((y) => y.id.includes('-t'));
    expect(after.filter((y) => !y.id.includes('t80_0'))).toEqual(before);
  });
  it('모양이 틀린 타일은 넣지 않는다', () => {
    addTile('81_0', { zones: 'o', paths: [], streams: [], shapes: [] });
    expect(hasTile('81_0')).toBe(false);
  });
});

describe('오늘의 상자와 도감', () => {
  it('매일 퀘스트를 2개 해야 열리고 하루 한 번만 열린다', () => {
    let s = initialState(1, seeded(1));
    expect(openDailyBox(s, seeded(2)).got).toBeNull();
    s = cheer(s, '지호');
    expect(questStars(s)).toBe(1);
    expect(openDailyBox(s, seeded(2)).got).toBeNull();
    s = completeWalk(s, CONFIG.quest.walkSteps);
    const before = Object.values(s.yarn).reduce((a, b) => a + b, 0);
    const r = openDailyBox(s, seeded(2));
    expect(r.got).not.toBeNull();
    expect(Object.values(r.state.yarn).reduce((a, b) => a + b, 0)).toBe(before + 1);
    expect(openDailyBox(r.state, seeded(3)).got).toBeNull();
  });
  it('날이 바뀌면 상자를 다시 열 수 있다', () => {
    let s = completeWalk(cheer(initialState(1, seeded(1)), '지호'), CONFIG.quest.walkSteps);
    s = openDailyBox(s, seeded(2)).state;
    s = startDay(s, 2, seeded(5));
    expect(s.today.boxOpened).toBe(false);
  });
  it('처음 얻은 실 색이 도감에 적힌다', () => {
    const s = initialState(1, seeded(1));
    expect(s.dex.yarn).toEqual(['orange', 'pink']);
    const next = completeWalk(s, CONFIG.quest.walkSteps);
    expect(next.dex.yarn).toContain('white');
  });
});

describe('미니게임', () => {
  it('같은 스테이지는 늘 같은 길이고, 잘 고르면 보스를 이긴다', () => {
    for (let st = 1; st <= 30; st++) {
      const a = miniStage(st);
      expect(miniStage(st)).toEqual(a);
      // 기준 인원(스테이지에 맞게 큰 사람)이 매번 더 나은 문을 고른 경우
      let best = CONFIG.mini.baseCount + 1 + Math.floor(st / 2);
      for (const [l, r] of a.rows) best = Math.max(applyGate(best, l), applyGate(best, r));
      expect(miniWin(a, best)).toBe(true);
      // 매번 더 나쁜 문을 고르면 진다
      let worst = CONFIG.mini.baseCount + 1 + Math.floor(st / 2);
      for (const [l, r] of a.rows) worst = Math.min(applyGate(worst, l), applyGate(worst, r));
      expect(miniWin(a, worst)).toBe(false);
    }
  });
  it('1단계는 레벨 1, 펫 없이도 깰 수 있다', () => {
    const a = miniStage(1);
    let best = miniStartCount(1, null);
    for (const [l, r] of a.rows) best = Math.max(applyGate(best, l), applyGate(best, r));
    expect(miniWin(a, best)).toBe(true);
  });
  it('실뭉치가 0이 되면 거기서 끝난다', () => {
    const st = { stage: 1, rows: [[{ kind: 'sub', n: 9 }, { kind: 'add', n: 1 }], [{ kind: 'add', n: 5 }, { kind: 'add', n: 5 }]], bossHp: 3, boss: 'bug' } as MiniStage;
    expect(miniRun(st, 3, [0, 0])).toBe(0);
    expect(miniRun(st, 3, [1, 0])).toBe(9);
  });
  it('번개는 달려야 생기고, 한 판에 하나 쓴다', () => {
    let s = initialState(5, seeded(1));
    expect(s.energy).toBe(CONFIG.mini.startEnergy);
    for (let i = 0; i < CONFIG.mini.startEnergy; i++) s = miniStart(s);
    expect(s.energy).toBe(0);
    expect(miniStart(s)).toBe(s);
    s = importWorkout(s, genDay(5), { id: 'm1', kind: 'run', indoor: true, label: '트레드밀', distanceKm: 4.6, durationMin: 30 }).state;
    expect(s.energy).toBe(4);
    s = importWorkout(s, genDay(5), { id: 'm2', kind: 'other', indoor: true, label: '요가', distanceKm: 0, durationMin: 40 }).state;
    expect(s.energy).toBe(5);
  });
  it('지금 스테이지를 이겨야만 다음이 열리고 보상을 받는다', () => {
    const s = initialState(5, seeded(1));
    expect(miniFinish(s, 1, false)).toBe(s);
    expect(miniFinish(s, 2, true)).toBe(s);
    const w = miniFinish(s, 1, true);
    expect(w.mini.stage).toBe(2);
    expect(w.lint + w.yarn.white * CONFIG.lint.perWhite).toBe(CONFIG.mini.winLint);
  });
});

describe('무한 달리기', () => {
  it('갈수록 빨라지고 촘촘해지되 한계가 있다', () => {
    expect(endlessSpeed(0)).toBe(CONFIG.endless.speed);
    expect(endlessSpeed(25)).toBeGreaterThan(endlessSpeed(5));
    expect(endlessSpeed(9999)).toBe(CONFIG.endless.maxSpeed);
    expect(endlessGap(0)).toBe(CONFIG.endless.gapM);
    expect(endlessGap(99999)).toBe(CONFIG.endless.minGapM);
  });
  it('점수만큼 실밥을 주고, 최고 기록을 넘기면 흰 실을 준다', () => {
    const s = initialState(5, seeded(1));
    const a = endlessFinish(s, 450);
    expect(a.mini.best).toBe(450);
    const total = (x: typeof s) => x.lint + x.yarn.white * CONFIG.lint.perWhite;
    expect(total(a) - total(s)).toBe(endlessLint(450) + CONFIG.lint.perWhite);
    const b = endlessFinish(a, 100);
    expect(b.mini.best).toBe(450);
    expect(total(b) - total(a)).toBe(endlessLint(100));
    expect(endlessLint(1e9)).toBe(CONFIG.endless.lintCap);
  });
});

describe('쉼터', () => {
  const here = { lat: 37.5444, lng: 127.0374 };
  it('늘 같은 자리에 있고 물 위에는 없다', () => {
    const a = sheltersAround(here, 1500);
    expect(a.length).toBeGreaterThan(3);
    expect(sheltersAround(here, 1500)).toEqual(a);
    expect(a.filter((s) => isWater(s.pos))).toHaveLength(0);
  });
  it('가까이 가야 들르고, 같은 곳은 하루 한 번', () => {
    const sh = sheltersAround(here, 1500)[0];
    let s = initialState(5, seeded(1));
    const far = visitShelter(s, { lat: sh.pos.lat + 0.01, lng: sh.pos.lng }, sh.id);
    expect(far.today.shelters).toHaveLength(0);
    s = visitShelter(s, sh.pos, sh.id);
    expect(s.today.shelters).toEqual([sh.id]);
    const total = (x: typeof s) => x.lint + x.yarn.white * CONFIG.lint.perWhite;
    expect(total(s)).toBe(CONFIG.shelter.lint);
    const again = visitShelter(s, sh.pos, sh.id);
    expect(again.today.shelters).toHaveLength(1);
    expect(total(again)).toBe(total(s));
    s = startDay(s, 6, seeded(2));
    expect(s.today.shelters).toHaveLength(0);
  });
  it('달리는 중에는 지나가면 저절로 들른다', () => {
    const sh = sheltersAround(here, 1500)[0];
    const s = initialState(5, seeded(1));
    const { state, events } = liveTick(s, genDay(5), sh.pos, 9, 1);
    expect(events.some((e) => e.t === 'shelter')).toBe(true);
    expect(state.today.shelters).toContain(sh.id);
  });
});

describe('장소별 몬스터', () => {
  it('그날 몬스터의 종류는 나타난 곳의 색으로 정해진다', () => {
    const want = { blue: 'slime', green: 'mushroom', orange: 'trash', pink: 'larva' } as Record<string, string>;
    for (let d = 1; d < 40; d++) {
      const bug = genDay(d).bug;
      const z = zoneOf(bug.pos);
      if (want[z]) expect(bug.kind).toBe(want[z]);
      expect(bug.name).toBe(CONFIG.monsters[bug.kind as keyof typeof CONFIG.monsters].name);
    }
  });
});

describe('내 방과 뽑기', () => {
  it('하루 한 번은 무료, 그다음은 뽑기권을 쓴다', () => {
    let s = initialState(5, seeded(1));
    expect(gachaFree(s)).toBe(true);
    const a = drawGacha(s, seeded(3));
    expect(a.result?.free).toBe(true);
    expect(a.state.tickets).toBe(s.tickets);
    const b = drawGacha(a.state, seeded(4));
    expect(b.result?.free).toBe(false);
    expect(b.state.tickets).toBe(s.tickets - 1);
    s = { ...b.state, tickets: 0 };
    expect(drawGacha(s, seeded(5)).result).toBeNull();
    expect(gachaFree(startDay(s, 6, seeded(6)))).toBe(true);
  });
  it('이미 가진 것은 실밥으로 바뀌고, 새것은 내 것이 된다', () => {
    let s = initialState(5, seeded(1));
    s = { ...s, tickets: 400 };
    const total = (x: typeof s) => x.lint + x.yarn.white * CONFIG.lint.perWhite;
    let dups = 0;
    const r = seeded(9);
    for (let i = 0; i < 300; i++) {
      const before = s;
      const d = drawGacha(s, r);
      s = d.state;
      const res = d.result!;
      const owned = res.kind === 'shoe' ? s.shoes.owned : s.room.owned;
      expect(owned).toContain(res.id);
      if (res.dup) {
        dups++;
        expect(total(s) - total(before)).toBe(GACHA.dupLint[res.rarity as keyof typeof GACHA.dupLint]);
      }
    }
    expect(dups).toBeGreaterThan(200);
    expect(new Set(s.room.owned).size).toBe(s.room.owned.length);
    expect(s.room.owned.length).toBe(Object.keys(FURNITURE).length);
    expect(s.shoes.owned.length).toBe(Object.keys(SHOES).length);
  });
  it('전설이 오래 안 나오면 반드시 나온다', () => {
    let s = { ...initialState(5, seeded(1)), tickets: 100 };
    const never = () => 0.999;
    let got = -1;
    for (let i = 1; i <= GACHA.pity && got < 0; i++) {
      const d = drawGacha(s, never);
      s = d.state;
      if (d.result?.rarity === 'legend') got = i;
    }
    expect(got).toBe(GACHA.pity);
  });
  it('가구는 맞는 자리에만, 가진 것만 놓는다', () => {
    let s = initialState(5, seeded(1));
    expect(placeFurniture(s, 'desk', 'bed_basic')).toBe(s);
    expect(placeFurniture(s, 'bed', 'bed_bunk')).toBe(s);
    s = { ...s, room: { ...s.room, owned: [...s.room.owned, 'wall_medals'] } };
    s = placeFurniture(s, 'wall', 'wall_medals');
    expect(s.room.placed.wall).toBe('wall_medals');
    s = placeFurniture(s, 'wall2', 'wall_medals');
    expect(s.room.placed.wall).toBeUndefined();
    expect(s.room.placed.wall2).toBe('wall_medals');
    expect(placeFurniture(s, 'bed', null).room.placed.bed).toBeUndefined();
    expect(wearShoe(s, 'shoe_gold')).toBe(s);
  });
});
