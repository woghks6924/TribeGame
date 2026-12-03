import { CONFIG, PETS, THEMES, YARN, emptyYarn } from './config';
import { newWeek, simulateOthersDay, teamScore } from './crew';
import { distToLineM, lineLengthM, moveMeters, pointAtM } from './geo';
import { addXp, canPay, collect, creditOf, levelCost, pay, simulateBattle } from './rules';
import type { DayWorld, GameState, Pet, PetType, Rand, RunReport, Workout, YarnColor } from './types';
import { CORRIDORS, areasTouched, corridorById, zoneOf } from './world';

/**
 * 게임 상태를 바꾸는 유일한 곳. 전부 순수 함수다:
 * 상태를 받아 새 상태를 돌려주고, 화면·저장·네트워크를 모른다.
 */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export const weekOf = (day: number) => Math.floor(day / 7);
export const activePet = (s: GameState): Pet | null => (s.active >= 0 ? s.pets[s.active] ?? null : null);
export const hasPet = (s: GameState, t: PetType) => s.pets.some((p) => p.type === t);
const freshToday = (): GameState['today'] => ({ collected: [], imported: [], bugDone: false, didWorkout: false, routes: 0 });
const freshQuests = (cheersReceived = 0): GameState['quests'] => ({ walkDone: false, pin: null, pinDone: false, cheered: false, cheersReceived });

export function initialState(day: number, rand: Rand): GameState {
  const week = newWeek(weekOf(day), rand);
  simulateOthersDay(week, rand);
  return {
    day,
    avatar: { level: 1, xp: 0, km: 0, streak: 0 },
    yarn: { ...emptyYarn(), orange: 3, pink: 2 },
    pets: [],
    active: -1,
    keyrings: [],
    wins: 0,
    losses: 0,
    history: [],
    knitRoutes: [],
    knitted: {},
    hidden: null,
    today: freshToday(),
    quests: freshQuests(),
    week,
    feed: '주황 실 3개와 분홍 실 2개로 시작합니다. 캐릭터 탭에서 첫 펫을 떠 보세요.',
  };
}

function checkCrewQuest(s: GameState): boolean {
  const total = s.week.ours.reduce((a, m) => a + m.km, 0);
  if (s.week.questDone || total < CONFIG.quest.crewKm || s.week.ours[0].workouts === 0) return false;
  s.week.questDone = true;
  s.yarn.gold++;
  return true;
}

function resolveWeek(s: GameState, rand: Rand, nextWeek: number): void {
  const w = s.week;
  const th = THEMES[w.theme];
  const a = teamScore(w.ours, w.theme);
  const b = teamScore(w.opp, w.theme);
  let text: string;
  if (a > b) {
    s.wins++;
    s.keyrings.push(th.keyring);
    s.yarn.gold++;
    text = `${th.name} 주간 승리 (${a} 대 ${b}). ${th.keyring}, 금실 1개 획득.`;
    if (s.wins === CONFIG.crew.seasonPetWins && !hasPet(s, 'haechi')) {
      s.pets.push({ type: 'haechi', lv: 1 });
      text += ' 시즌 한정 펫 해치 획득.';
    }
  } else {
    s.losses++;
    text = `${th.name} 주간 ${a === b ? '무승부' : '패배'} (${a} 대 ${b}).`;
    if (w.ours[0].workouts > 0) {
      s.yarn.white += 2;
      text += ' 참가 보상으로 흰 실 2개 획득.';
    }
  }
  s.history.unshift(text);
  s.history = s.history.slice(0, 12);
  s.week = newWeek(nextWeek, rand);
  s.feed = text;
}

/** 앱을 열 때마다 부른다. 날짜가 바뀌었으면 그 사이 일을 한꺼번에 처리한다. */
export function startDay(prev: GameState, day: number, rand: Rand): GameState {
  if (day <= prev.day) return prev;
  const s = clone(prev);
  const gap = day - s.day;
  if (gap > 1 || !s.today.didWorkout) s.avatar.streak = 0;
  s.feed = '';
  for (let d = s.day + 1; d <= day && d <= s.day + 14; d++) {
    if (weekOf(d) !== s.week.n) resolveWeek(s, rand, weekOf(d));
    simulateOthersDay(s.week, rand);
  }
  if (s.hidden) {
    s.hidden.daysLeft -= gap;
    if (s.hidden.daysLeft <= 0) {
      s.hidden = null;
      s.feed ||= '히든 몬스터가 떠났습니다.';
    } else {
      const d = 1 + Math.floor(rand() * 3);
      s.hidden.hp = Math.max(1, s.hidden.hp - d);
      s.feed ||= `크루원이 같은 곳을 지나며 히든 몬스터에게 ${d}타를 넣었습니다.`;
    }
  } else if (rand() < CONFIG.battle.hiddenChance) {
    const c = CORRIDORS[Math.floor(rand() * CORRIDORS.length)];
    const pos = pointAtM(c.line, rand() * lineLengthM(c.line));
    const hp = CONFIG.battle.hiddenBaseHp + s.avatar.level * CONFIG.battle.hiddenHpPerLevel;
    s.hidden = { id: `hidden-${day}`, name: '실타래 도둑', pos, hp, maxHp: hp, hidden: true, daysLeft: CONFIG.battle.hiddenDays, hint: moveMeters(pos, (rand() - 0.5) * 900, (rand() - 0.5) * 900) };
    s.feed ||= '어딘가에서 낌새가 느껴집니다. 히든 몬스터는 3일 동안 머뭅니다.';
  }
  const cheers = rand() < 0.5 ? 1 : 0;
  s.day = day;
  s.today = freshToday();
  s.quests = freshQuests(cheers);
  if (cheers) s.feed ||= '크루원이 응원을 보냈습니다. 다음 전투에서 1타가 추가됩니다.';
  if (checkCrewQuest(s)) s.feed = '크루 퀘스트 달성. 금실 1개를 받았습니다.';
  s.feed ||= '새 실이 깔렸습니다.';
  return s;
}

/** 운동 기록 하나를 게임에 반영한다. 같은 기록은 한 번만 들어간다. */
export function importWorkout(prev: GameState, world: DayWorld, w: Workout): { state: GameState; report: RunReport | null } {
  if (prev.today.imported.includes(w.id)) return { state: prev, report: null };
  const s = clone(prev);
  const pet = activePet(s);
  const credit = creditOf(w);
  const hits = credit.hits + s.quests.cheersReceived;
  s.quests.cheersReceived = 0;
  if (!s.today.didWorkout) s.avatar.streak++;
  s.today.didWorkout = true;
  s.today.imported.push(w.id);

  const report: RunReport = { workout: w, tier: credit.tier, yarn: {}, pinBonus: null, battles: [], support: null, xp: credit.xp, levelUps: 0, level: s.avatar.level, streak: s.avatar.streak, hits, questGold: false };
  const give = (c: YarnColor, n: number) => {
    s.yarn[c] += n;
    report.yarn[c] = (report.yarn[c] ?? 0) + n;
  };
  const me = s.week.ours[0];
  me.workouts++;
  me.minutes += w.durationMin;

  if (credit.tier === 'outdoor' && w.route) {
    const route = w.route;
    const c = collect(world, route, pet, s.today.collected);
    s.today.collected.push(...c.ids);
    (Object.keys(c.got) as YarnColor[]).forEach((k) => give(k, c.got[k] ?? 0));

    const areas = areasTouched(route);
    areas.forEach((id) => {
      s.knitted[id] = (s.knitted[id] ?? 0) + 1;
      if (!me.areas.includes(id)) me.areas.push(id);
    });
    s.knitRoutes = [...s.knitRoutes, route].slice(-30);
    s.today.routes++;

    const pin = s.quests.pin ? corridorById(s.quests.pin) : undefined;
    if (pin && !s.quests.pinDone && areasTouched(route, CONFIG.pinRadiusM).includes(pin.id)) {
      s.quests.pinDone = true;
      give(pin.main, 1);
      report.pinBonus = pin.main;
    }

    const reach = c.radiusM + CONFIG.encounterExtraM;
    if (!s.today.bugDone && distToLineM(world.bug.pos, route) <= reach) {
      const r = simulateBattle(world.bug, hits, s.avatar.level, pet, s.avatar.streak);
      report.battles.push(r);
      if (r.win) {
        s.today.bugDone = true;
        give(zoneOf(world.bug.pos), 2);
        report.xp += CONFIG.xp.bug;
      }
    }
    if (s.hidden && distToLineM(s.hidden.pos, route) <= reach) {
      const r = simulateBattle(s.hidden, hits, s.avatar.level, pet, s.avatar.streak);
      report.battles.push(r);
      if (r.win) {
        s.hidden = null;
        give('gold', 2);
        give('silver', 1);
        report.xp += CONFIG.xp.hidden;
      } else {
        s.hidden.hp = r.hpLeft;
      }
    }
  } else {
    if (credit.white > 0) give('white', credit.white);
    // 원격 지원: 지도 밖 운동도 크루가 쫓는 히든 몬스터에게 타격을 보탠다.
    if (s.hidden && hits > 0) {
      const dmg = Math.min(hits, s.hidden.hp);
      s.hidden.hp -= dmg;
      const killed = s.hidden.hp <= 0;
      report.support = { dmg, killed };
      if (killed) {
        s.hidden = null;
        give('gold', 1);
      }
    }
  }
  if (w.kind === 'run') {
    s.avatar.km = Math.round((s.avatar.km + w.distanceKm) * 10) / 10;
    me.km = Math.round((me.km + w.distanceKm) * 10) / 10;
  }
  report.levelUps = addXp(s.avatar, report.xp);
  report.level = s.avatar.level;
  report.questGold = checkCrewQuest(s);
  s.feed = `${w.label} 기록을 반영했습니다.`;
  return { state: s, report };
}

/* ---------- 캐릭터 탭의 행동 ---------- */
export function knitPet(prev: GameState, type: PetType): GameState {
  const cost = PETS[type].cost;
  if (!cost || hasPet(prev, type) || !canPay(prev.yarn, cost)) return prev;
  const s = clone(prev);
  pay(s.yarn, cost);
  s.pets.push({ type, lv: 1 });
  s.active = s.pets.length - 1;
  s.feed = `새 펫 ${PETS[type].name} 완성. 다음 달리기에 데려갑니다.`;
  return s;
}
export function levelUpPet(prev: GameState, index: number): GameState {
  const p = prev.pets[index];
  if (!p || p.lv >= CONFIG.pet.maxLevel || !canPay(prev.yarn, levelCost(p))) return prev;
  const s = clone(prev);
  pay(s.yarn, levelCost(p));
  s.pets[index].lv++;
  s.feed = `${PETS[p.type].name} 레벨 ${s.pets[index].lv} 달성.`;
  return s;
}
export function setActivePet(prev: GameState, index: number): GameState {
  return index >= -1 && index < prev.pets.length ? { ...prev, active: index } : prev;
}
/** 흰 실 2개를 색 실 1개로. 금실·은실은 바꿀 수 없다. */
export function exchangeWhite(prev: GameState, to: YarnColor): GameState {
  if (to === 'gold' || to === 'silver' || to === 'white' || prev.yarn.white < CONFIG.white.exchangeRate) return prev;
  const s = clone(prev);
  s.yarn.white -= CONFIG.white.exchangeRate;
  s.yarn[to]++;
  s.feed = `흰 실 ${CONFIG.white.exchangeRate}개를 ${YARN[to].name} 1개로 바꿨습니다.`;
  return s;
}

/* ---------- 매일 퀘스트 3개: 걸음 수, 찜하기, 응원 ---------- */
export function completeWalk(prev: GameState, steps: number): GameState {
  if (prev.quests.walkDone || steps < CONFIG.quest.walkSteps) return prev;
  const s = clone(prev);
  s.quests.walkDone = true;
  s.yarn.white++;
  s.feed = `${steps.toLocaleString()}보 산책. 펫이 흰 실 1개를 물어왔습니다.`;
  return s;
}
export function setPin(prev: GameState, corridorId: string | null): GameState {
  if (prev.quests.pinDone || (corridorId !== null && !corridorById(corridorId))) return prev;
  return { ...prev, quests: { ...prev.quests, pin: corridorId } };
}
export function cheer(prev: GameState, mateName: string): GameState {
  if (prev.quests.cheered) return prev;
  return { ...prev, quests: { ...prev.quests, cheered: true }, feed: `${mateName}에게 응원을 보냈습니다.` };
}
