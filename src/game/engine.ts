import { CONFIG, FURNITURE, GACHA, PETS, ROOM_SPOTS, SHOES, THEMES, YARN, emptyYarn } from './config';
import type { Rarity } from './config';
import { newWeek, simulateOthersDay, teamScore } from './crew';
import { distToLineM, lineLengthM, moveMeters, pointAtM } from './geo';
import { addXp, canPay, collect, creditOf, levelCost, pay, pickupRadiusM, simulateBattle } from './rules';
import { metersBetween } from './geo';
import type { BattleResult, DayWorld, GameState, LatLng, LiveEvent, LiveMode, Monster, Pet, PetType, Rand, RunReport, Workout, YarnColor } from './types';
import { lintAround } from './spawn';
import { seeded } from './rng';
import { endlessLint } from './minigame';
import { SHELTER_NAME, sheltersAlong, sheltersAround } from './shelters';
import type { Shelter } from './shelters';
import { CORRIDORS, areasTouched, corridorById, zoneOf } from './world';

/**
 * 게임 상태를 바꾸는 유일한 곳. 전부 순수 함수다:
 * 상태를 받아 새 상태를 돌려주고, 화면·저장·네트워크를 모른다.
 */
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
export const weekOf = (day: number) => Math.floor(day / 7);
export const activePet = (s: GameState): Pet | null => (s.active >= 0 ? s.pets[s.active] ?? null : null);
export const hasPet = (s: GameState, t: PetType) => s.pets.some((p) => p.type === t);
const freshToday = (): GameState['today'] => ({ collected: [], imported: [], bugDone: false, didWorkout: false, routes: 0, walkPicks: 0, liveFought: [], lint: 0, boxOpened: false, shelters: [] });
/** 상태를 돌려주기 직전에 부른다. 새로 얻은 실 색을 도감에 적는다. */
function seal(prev: GameState, s: GameState): GameState {
  for (const k of Object.keys(s.yarn) as YarnColor[]) if (s.yarn[k] > prev.yarn[k] && !s.dex.yarn.includes(k)) s.dex.yarn.push(k);
  return s;
}
/** 처음 받는 방: 기본 침대와 크림 러닝화 */
export const freshRoom = (): Pick<GameState, 'room' | 'shoes' | 'tickets' | 'gacha' | 'stats'> => ({
  room: { owned: ['bed_basic'], placed: { bed: 'bed_basic' } },
  shoes: { owned: ['shoe_cream'], wearing: 'shoe_cream' },
  tickets: 1,
  gacha: { freeDay: -1, sinceLegend: 0 },
  stats: { cards: 0 },
});
/** 도감에 몬스터 종류를 적는다 */
function noteKind(s: GameState, m: Monster): void {
  const k = m.kind ?? (m.hidden ? 'thief' : 'larva');
  s.dex.kinds ??= [];
  if (!s.dex.kinds.includes(k)) s.dex.kinds.push(k);
}
/** 쉼터 한 곳 들르기(상태를 직접 고친다). 하루 한도와 이미 들른 곳은 건너뛴다. */
function takeShelter(s: GameState, sh: Shelter): boolean {
  const C = CONFIG.shelter;
  if (s.today.shelters.includes(sh.id) || s.today.shelters.length >= C.dailyCap) return false;
  s.today.shelters.push(sh.id);
  s.lint += C.lint;
  // 같은 쉼터·같은 날이면 늘 같은 결과(씨앗)
  const r = seeded((s.day * 31 + sh.id.length * 7 + sh.id.charCodeAt(sh.id.length - 1)) >>> 0);
  if (r() < C.yarnChance) s.yarn[zoneOf(sh.pos)]++;
  const white = Math.floor(s.lint / CONFIG.lint.perWhite);
  s.lint -= white * CONFIG.lint.perWhite;
  s.yarn.white += white;
  return true;
}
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
    storedHits: 0,
    lint: 0,
    today: freshToday(),
    energy: CONFIG.mini.startEnergy,
    mini: { stage: 1 },
    ...freshRoom(),
    dex: { yarn: ['orange', 'pink'], bug: 0, hidden: 0, kinds: [] },
    quests: freshQuests(),
    week,
    feed: '주황 실 3개와 분홍 실 2개로 시작합니다. 뜨개방에서 첫 펫을 떠 보세요.',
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
    s.tickets += GACHA.tickets.weeklyWin;
    s.keyrings.push(th.keyring);
    s.yarn.gold++;
    text = `${th.name} 주간 승리 (${a} 대 ${b}). ${th.keyring}, 금실 1개, 뽑기권 ${GACHA.tickets.weeklyWin}장 획득.`;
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
  return seal(prev, s);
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
  s.storedHits = Math.min(CONFIG.live.storedHitsCap, s.storedHits + credit.hits);
  s.energy = Math.min(CONFIG.mini.energyCap, s.energy + (w.kind === 'run' ? Math.floor(w.distanceKm) * CONFIG.mini.energyPerKm : CONFIG.mini.energyOther));

  const report: RunReport = { workout: w, tier: credit.tier, yarn: {}, pinBonus: null, battles: [], support: null, xp: credit.xp, levelUps: 0, level: s.avatar.level, streak: s.avatar.streak, hits, questGold: false, shelters: 0 };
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
    const before = { ...s.yarn };
    for (const sh of sheltersAlong(route)) if (takeShelter(s, sh)) report.shelters++;
    (Object.keys(s.yarn) as YarnColor[]).forEach((k) => {
      const d = s.yarn[k] - before[k];
      if (d > 0) report.yarn[k] = (report.yarn[k] ?? 0) + d;
    });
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
        s.dex.bug++;
        noteKind(s, world.bug);
        give(zoneOf(world.bug.pos), 2);
        report.xp += CONFIG.xp.bug;
      }
    }
    if (s.hidden && distToLineM(s.hidden.pos, route) <= reach) {
      const r = simulateBattle(s.hidden, hits, s.avatar.level, pet, s.avatar.streak);
      report.battles.push(r);
      if (r.win) {
        noteKind(s, s.hidden);
        s.hidden = null;
        s.dex.hidden++;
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
        noteKind(s, s.hidden);
        s.hidden = null;
        s.dex.hidden++;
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
  return { state: seal(prev, s), report };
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
  return seal(prev, s);
}

/* ---------- 매일 퀘스트 3개: 걸음 수, 찜하기, 응원 ---------- */
export function completeWalk(prev: GameState, steps: number): GameState {
  if (prev.quests.walkDone || steps < CONFIG.quest.walkSteps) return prev;
  const s = clone(prev);
  s.quests.walkDone = true;
  s.yarn.white++;
  s.feed = `${steps.toLocaleString()}보 산책. 펫이 흰 실 1개를 물어왔습니다.`;
  return seal(prev, s);
}
export function setPin(prev: GameState, corridorId: string | null): GameState {
  if (prev.quests.pinDone || (corridorId !== null && !corridorById(corridorId))) return prev;
  return { ...prev, quests: { ...prev.quests, pin: corridorId } };
}
export function cheer(prev: GameState, mateName: string): GameState {
  if (prev.quests.cheered) return prev;
  return { ...prev, quests: { ...prev.quests, cheered: true }, feed: `${mateName}에게 응원을 보냈습니다.` };
}

/** 오늘 끝낸 매일 퀘스트 수 (0~3) */
export const questStars = (s: GameState) => Number(s.quests.walkDone) + Number(s.quests.pinDone) + Number(s.quests.cheered);
const BOX_COLORS: YarnColor[] = ['blue', 'green', 'pink', 'orange'];
/**
 * 오늘의 상자. 매일 퀘스트를 boxNeed 개 하면 하루 한 번 열 수 있다.
 * 색 실 1개가 나오고, 낮은 확률로 금실이 대신 나온다. 3개를 다 했으면 흰 실 1개가 덤으로 붙는다.
 */
export function openDailyBox(prev: GameState, rand: Rand): { state: GameState; got: Partial<Record<YarnColor, number>> | null } {
  if (prev.today.boxOpened || questStars(prev) < CONFIG.quest.boxNeed) return { state: prev, got: null };
  const s = clone(prev);
  s.today.boxOpened = true;
  const roll = rand();
  const color: YarnColor = roll < CONFIG.quest.boxGoldChance ? 'gold' : BOX_COLORS[Math.floor(rand() * BOX_COLORS.length)];
  const got: Partial<Record<YarnColor, number>> = { [color]: 1 };
  s.yarn[color]++;
  if (questStars(s) >= 3) {
    s.yarn.white++;
    got.white = 1;
    s.tickets += GACHA.tickets.boxThreeStars;
  }
  s.feed = `오늘의 상자에서 ${YARN[color].name} 1개가 나왔습니다.`;
  return { state: seal(prev, s), got };
}

/* ---------- 미니게임 ---------- */
/** 한 판 시작: 번개 1개를 쓴다. 없으면 그대로. */
export function miniStart(prev: GameState): GameState {
  if (prev.energy <= 0) return prev;
  return { ...prev, energy: prev.energy - 1 };
}
/**
 * 한 판 끝. 지금 도전 중인 스테이지를 이겼을 때만 다음 스테이지가 열리고 보상을 받는다.
 * 보상: 실밥(모이면 흰 실), 큰 보스 스테이지는 흰 실.
 */
export function miniFinish(prev: GameState, stage: number, win: boolean): GameState {
  if (!win || stage !== prev.mini.stage) return prev;
  const M = CONFIG.mini;
  const s = clone(prev);
  s.mini.stage++;
  s.lint += M.winLint;
  const white = Math.floor(s.lint / CONFIG.lint.perWhite) + (stage % M.bigBossEvery === 0 ? M.bigBossWhite : 0);
  s.lint %= CONFIG.lint.perWhite;
  s.yarn.white += white;
  s.feed = `미니게임 ${stage}단계 통과. 실밥 ${M.winLint}개${white ? `, 흰 실 ${white}개` : ''}를 받았습니다.`;
  return seal(prev, s);
}

/** 무한 달리기 한 판 끝. 점수만큼 실밥, 최고 기록을 넘기면 흰 실 1개. */
export function endlessFinish(prev: GameState, score: number): GameState {
  const s = clone(prev);
  const lint = endlessLint(score);
  const record = score > (s.mini.best ?? 0);
  if (record) s.mini.best = score;
  if (record && score > 0) s.tickets += GACHA.tickets.endlessRecord;
  s.lint += lint;
  const white = Math.floor(s.lint / CONFIG.lint.perWhite) + (record && score > 0 ? 1 : 0);
  s.lint %= CONFIG.lint.perWhite;
  s.yarn.white += white;
  s.feed = `무한 달리기 ${score}점${record ? ' (최고 기록)' : ''}. 실밥 ${lint}개${white ? `, 흰 실 ${white}개` : ''}.`;
  return seal(prev, s);
}

/* ---------- 내 방과 뽑기 ---------- */
export type GachaResult = { id: string; kind: 'furniture' | 'shoe'; rarity: Rarity; dup: boolean; lint: number; free: boolean };
const RARITY_DOWN: Rarity[] = ['legend', 'epic', 'rare', 'common'];
const gachaPool = (rarity: Rarity) => [
  ...Object.entries(FURNITURE).filter(([, v]) => v.rarity === rarity).map(([id]) => ({ id, kind: 'furniture' as const })),
  ...Object.entries(SHOES).filter(([, v]) => v.rarity === rarity).map(([id]) => ({ id, kind: 'shoe' as const })),
];
/** 오늘 무료 뽑기가 남았는가 */
export const gachaFree = (s: GameState) => s.gacha.freeDay !== s.day;
/**
 * 뽑기 한 번. 오늘 무료가 남았으면 무료, 아니면 뽑기권 1장. 둘 다 없으면 그대로.
 * 이미 가진 것이 나오면 실밥으로 바뀐다.
 */
export function drawGacha(prev: GameState, rand: Rand): { state: GameState; result: GachaResult | null } {
  const free = gachaFree(prev);
  if (!free && prev.tickets <= 0) return { state: prev, result: null };
  const s = clone(prev);
  if (free) s.gacha.freeDay = s.day;
  else s.tickets--;
  const R = GACHA.rates;
  const roll = rand();
  let rarity: Rarity = s.gacha.sinceLegend + 1 >= GACHA.pity || roll < R.legend ? 'legend' : roll < R.legend + R.epic ? 'epic' : roll < R.legend + R.epic + R.rare ? 'rare' : 'common';
  // 그 등급에 물건이 없으면 한 단계씩 내려간다
  while (gachaPool(rarity).length === 0) rarity = RARITY_DOWN[Math.min(RARITY_DOWN.length - 1, RARITY_DOWN.indexOf(rarity) + 1)];
  s.gacha.sinceLegend = rarity === 'legend' ? 0 : s.gacha.sinceLegend + 1;
  const pool = gachaPool(rarity);
  const pick = pool[Math.floor(rand() * pool.length)];
  const owned = pick.kind === 'shoe' ? s.shoes.owned : s.room.owned;
  const dup = owned.includes(pick.id);
  let lint = 0;
  if (dup) {
    lint = GACHA.dupLint[rarity as keyof typeof GACHA.dupLint];
    s.lint += lint;
    const white = Math.floor(s.lint / CONFIG.lint.perWhite);
    s.lint %= CONFIG.lint.perWhite;
    s.yarn.white += white;
  } else {
    owned.push(pick.id);
  }
  const name = pick.kind === 'shoe' ? SHOES[pick.id as keyof typeof SHOES].name : FURNITURE[pick.id as keyof typeof FURNITURE].name;
  s.feed = dup ? `${name}: 이미 가진 것이라 실밥 ${lint}개로 바뀌었습니다.` : `${name} 획득.`;
  return { state: seal(prev, s), result: { ...pick, rarity, dup, lint, free } };
}
/** 자리에 가구 놓기(id 가 null 이면 치우기). 가진 가구여야 하고 자리 종류가 맞아야 한다. */
export function placeFurniture(prev: GameState, spot: string, id: string | null): GameState {
  const sp = ROOM_SPOTS.find((x) => x.spot === spot);
  if (!sp) return prev;
  const placed = { ...prev.room.placed };
  if (id === null) delete placed[spot];
  else {
    const f = FURNITURE[id as keyof typeof FURNITURE];
    if (!f || f.slot !== sp.slot || !prev.room.owned.includes(id)) return prev;
    // 같은 가구를 두 자리에 놓지 않는다
    for (const k of Object.keys(placed)) if (placed[k] === id) delete placed[k];
    placed[spot] = id;
  }
  return { ...prev, room: { ...prev.room, placed } };
}
export function wearShoe(prev: GameState, id: string | null): GameState {
  if (id !== null && !prev.shoes.owned.includes(id)) return prev;
  return { ...prev, shoes: { ...prev.shoes, wearing: id } };
}
export const noteCardShared = (prev: GameState): GameState => ({ ...prev, stats: { cards: prev.stats.cards + 1 } });

/* ---------- 실시간 탐험 ---------- */
export function liveModeOf(speedKmh: number): LiveMode {
  if (speedKmh > CONFIG.live.maxKmh) return 'paused';
  return speedKmh >= CONFIG.live.runMinKmh ? 'run' : 'walk';
}

function settleBattle(s: GameState, world: DayWorld, r: BattleResult): void {
  const m = r.monster;
  s.today.liveFought.push(m.id);
  if (r.win) noteKind(s, m);
  if (m.hidden) {
    if (r.win) {
      s.hidden = null;
      s.dex.hidden++;
      s.yarn.gold += 2;
      s.yarn.silver += 1;
      addXp(s.avatar, CONFIG.xp.hidden);
    } else if (s.hidden) {
      s.hidden.hp = r.hpLeft;
    }
  } else if (r.win) {
    s.today.bugDone = true;
    s.dex.bug++;
    s.yarn[zoneOf(world.bug.pos)] += 2;
    addXp(s.avatar, CONFIG.xp.bug);
  }
}

/**
 * 위치가 바뀔 때마다 부른다.
 * 달리는 속도: 범위 안의 실을 전부 자동으로 줍고, 몬스터는 이번 탐험에서 달린 거리만큼의 타수로 자동 전투.
 * 걷는 속도: 자동으로는 히든 위치만 알아낸다. 줍기와 전투는 liveTapYarn·liveFight 로 직접 한다.
 * 운동 기록 자체(경험치, 연속일, 크루 점수)는 여기서 주지 않는다. 나중에 기록을 가져올 때 반영된다.
 */
export function liveTick(prev: GameState, world: DayWorld, pos: LatLng, speedKmh: number, sessionKm: number): { state: GameState; events: LiveEvent[] } {
  const mode = liveModeOf(speedKmh);
  if (mode === 'paused') return { state: prev, events: [] };
  const events: LiveEvent[] = [];
  const s = clone(prev);
  const pet = activePet(s);

  if (s.hidden && !s.hidden.revealed && metersBetween(pos, s.hidden.pos) <= CONFIG.live.revealRadiusM) {
    s.hidden.revealed = true;
    events.push({ t: 'reveal' });
  }
  // 실밥은 걷든 달리든 지나가면 붙는다.
  const L = CONFIG.lint;
  const fluff = s.today.lint < L.dailyCap ? lintAround(s.day, pos, L.radiusM).filter((f) => !s.today.collected.includes(f.id)).slice(0, L.dailyCap - s.today.lint) : [];
  if (fluff.length > 0) {
    s.today.collected.push(...fluff.map((f) => f.id));
    s.today.lint += fluff.length;
    s.lint += fluff.length;
    const white = Math.floor(s.lint / L.perWhite);
    s.lint -= white * L.perWhite;
    s.yarn.white += white;
    events.push({ t: 'lint', n: fluff.length, white });
  }
  if (mode === 'run') {
    for (const sh of sheltersAround(pos, CONFIG.shelter.radiusM)) if (takeShelter(s, sh)) events.push({ t: 'shelter', id: sh.id, name: SHELTER_NAME[sh.kind] });
    const c = collect(world, [pos], pet, s.today.collected);
    s.today.collected.push(...c.ids);
    (Object.keys(c.got) as YarnColor[]).forEach((k) => {
      s.yarn[k] += c.got[k] ?? 0;
      events.push({ t: 'yarn', color: k, n: c.got[k] ?? 0 });
    });
    const reach = c.radiusM + CONFIG.encounterExtraM;
    const hits = Math.max(1, Math.round(sessionKm));
    const targets: Monster[] = [];
    if (!s.today.bugDone) targets.push(world.bug);
    if (s.hidden) targets.push(s.hidden);
    for (const m of targets) {
      if (s.today.liveFought.includes(m.id) || metersBetween(pos, m.pos) > reach) continue;
      const r = simulateBattle(m, hits, s.avatar.level, pet, s.avatar.streak);
      settleBattle(s, world, r);
      events.push({ t: 'battle', result: r });
    }
  }
  if (events.length === 0) return { state: prev, events };
  const last = events[events.length - 1];
  s.feed = last.t === 'shelter' ? `${last.name}에 들러 실밥 ${CONFIG.shelter.lint}개를 받았습니다.` : last.t === 'lint' ? (last.white ? `실밥 ${L.perWhite}개가 모여 흰 실 ${last.white}개가 됐습니다.` : `실밥을 주웠습니다. ${s.lint}/${L.perWhite}`) : last.t === 'yarn' ? `${YARN[last.color].name} ${last.n}개를 주웠습니다.` : last.t === 'reveal' ? '히든 몬스터의 정확한 위치를 찾았습니다. 달려서 잡을 수 있습니다.' : last.result.win ? `${last.result.monster.name} 처치.` : `${last.result.monster.name}: ${last.result.reason}. 체력 ${last.result.hpLeft} 남음.`;
  return { state: seal(prev, s), events };
}

/** 걷는 중에 탭해서 줍기. 하루 개수 제한이 있고 금실·은실은 못 줍는다. */
export function liveTapYarn(prev: GameState, world: DayWorld, pos: LatLng, yarnId: string): GameState {
  const y = world.yarns.find((v) => v.id === yarnId);
  if (!y || prev.today.collected.includes(y.id) || y.color === 'gold' || y.color === 'silver') return prev;
  if (prev.today.walkPicks >= CONFIG.live.walkCap || metersBetween(pos, y.pos) > CONFIG.live.tapRadiusM) return prev;
  const s = clone(prev);
  s.today.collected.push(y.id);
  s.today.walkPicks++;
  s.yarn[y.color]++;
  s.feed = `${YARN[y.color].name} 1개를 주웠습니다. 오늘 산책 줍기 ${s.today.walkPicks}/${CONFIG.live.walkCap}.`;
  return seal(prev, s);
}

/** 걷는 중에 좀벌레와 싸우기. 쌓아둔 타수를 쓴다. 히든 몬스터는 달려야 잡는다. */
export function liveFightBug(prev: GameState, world: DayWorld, pos: LatLng): { state: GameState; result: BattleResult | null } {
  if (prev.today.bugDone || prev.storedHits <= 0 || metersBetween(pos, world.bug.pos) > CONFIG.live.tapRadiusM) return { state: prev, result: null };
  const s = clone(prev);
  const r = simulateBattle(world.bug, s.storedHits, s.avatar.level, activePet(s), s.avatar.streak);
  s.storedHits -= r.steps.filter((x) => x.t === 'hit').length;
  settleBattle(s, world, r);
  s.today.liveFought = s.today.liveFought.filter((id) => id !== world.bug.id || r.win);
  s.feed = r.win ? `${world.bug.name} 처치.` : `${world.bug.name}: ${r.reason}.`;
  return { state: seal(prev, s), result: r };
}

/** 걷는 중에 쉼터 누르기. 가까이(반경 안) 있어야 한다. */
export function visitShelter(prev: GameState, pos: LatLng, id: string): GameState {
  const sh = sheltersAround(pos, CONFIG.shelter.radiusM * 3).find((x) => x.id === id);
  const C = CONFIG.shelter;
  if (!sh) return { ...prev, feed: '더 가까이 가야 합니다.' };
  if (prev.today.shelters.includes(id)) return { ...prev, feed: '오늘 이미 들른 곳입니다. 내일 다시 옵니다.' };
  if (prev.today.shelters.length >= C.dailyCap) return { ...prev, feed: `오늘은 쉼터를 ${C.dailyCap}곳 들렀습니다.` };
  if (metersBetween(pos, sh.pos) > C.radiusM) return { ...prev, feed: `더 가까이 가야 합니다(${C.radiusM}m 안).` };
  const s = clone(prev);
  const before = s.yarn[zoneOf(sh.pos)];
  takeShelter(s, sh);
  s.feed = `${SHELTER_NAME[sh.kind]}에 들러 실밥 ${C.lint}개${s.yarn[zoneOf(sh.pos)] > before ? `와 ${YARN[zoneOf(sh.pos)].name} 1개` : ''}를 받았습니다.`;
  return seal(prev, s);
}

/** 지금 위치에서 탭할 수 있는 것들 */
export function liveNearby(s: GameState, world: DayWorld, pos: LatLng) {
  const within = (p: LatLng) => metersBetween(pos, p) <= CONFIG.live.tapRadiusM;
  return {
    yarns: world.yarns.filter((y) => !s.today.collected.includes(y.id) && within(y.pos)),
    bug: !s.today.bugDone && within(world.bug.pos),
    autoRadiusM: pickupRadiusM(activePet(s)),
  };
}
