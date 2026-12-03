import { CONFIG, PETS } from './config';
import { distToLineM } from './geo';
import type { BattleResult, BattleStep, DayWorld, LatLng, Monster, Pet, Tier, Workout, Yarn, YarnColor } from './types';

/* ---------- 운동 3단 인정 ---------- */
export function tierOf(w: Workout): Tier {
  if (w.kind === 'run') return !w.indoor && w.route && w.route.length > 1 ? 'outdoor' : 'indoor';
  return 'other';
}
/** 달린 기록이 곧 전투력이다. 러닝은 거리로, 다른 운동은 시간으로만 환산한다. */
export function creditOf(w: Workout): { tier: Tier; xp: number; hits: number; white: number } {
  const tier = tierOf(w);
  if (tier === 'other') {
    const tens = Math.floor(w.durationMin / 10);
    return { tier, xp: tens * CONFIG.xp.perTenMinOther, hits: tens, white: w.durationMin >= 20 ? Math.max(1, Math.floor(w.durationMin / CONFIG.white.minPerYarnOther)) : 0 };
  }
  const base = { tier, xp: Math.round(w.distanceKm * CONFIG.xp.perKm), hits: Math.max(1, Math.round(w.distanceKm)) };
  return { ...base, white: tier === 'indoor' ? Math.max(1, Math.floor(w.distanceKm / CONFIG.white.kmPerYarn)) : 0 };
}

/* ---------- 펫 능력 ---------- */
export function pickupRadiusM(pet: Pet | null): number {
  let r: number = CONFIG.pickupRadiusM;
  if (pet?.type === 'shiba') r *= 1.4 + 0.2 * (pet.lv - 1);
  if (pet?.type === 'haechi') r *= 1.2;
  return r;
}
export function petBonus(pet: Pet | null): number {
  if (!pet) return 0;
  const base = pet.type === 'dragon' ? 2 : pet.type === 'tiger' || pet.type === 'haechi' ? 1 : 0;
  return base + (pet.lv - 1);
}
export const hitDamage = (level: number, pet: Pet | null) => 1 + Math.floor((level - 1) / 2) + petBonus(pet);

/* ---------- 실 줍기 ---------- */
export function collect(world: DayWorld, route: LatLng[], pet: Pet | null, already: string[]): { got: Partial<Yarn>; ids: string[]; radiusM: number } {
  const radiusM = pickupRadiusM(pet);
  const got: Partial<Yarn> = {};
  const ids: string[] = [];
  for (const y of world.yarns) {
    if (already.includes(y.id) || distToLineM(y.pos, route) > radiusM) continue;
    const double = (pet?.type === 'otter' && y.color === 'blue') || (pet?.type === 'squirrel' && y.color === 'green');
    got[y.color] = (got[y.color] ?? 0) + (double ? 2 : 1);
    ids.push(y.id);
  }
  return { got, ids, radiusM };
}

/* ---------- 자동 전투: 타수 = 기록, 방어 = 꾸준함 ---------- */
export function simulateBattle(monster: Monster, hits: number, level: number, pet: Pet | null, streak: number): BattleResult {
  const b = CONFIG.battle;
  const dmg = hitDamage(level, pet);
  let hp = monster.hp;
  let hearts: number = b.hearts;
  let blocks = Math.min(b.maxBlocks, Math.floor(streak / b.streakPerBlock));
  const steps: BattleStep[] = [];
  const done = (win: boolean, reason: string): BattleResult => ({ monster, win, steps, hpLeft: hp, dmg, hits, reason });
  for (let i = 1; i <= hits; i++) {
    hp = Math.max(0, hp - dmg);
    steps.push({ t: 'hit', n: i, dmg, hp });
    if (hp === 0) return done(true, '');
    if (i % b.counterEvery === 0) {
      if (blocks > 0) {
        blocks--;
        steps.push({ t: 'block' });
      } else {
        hearts--;
        steps.push({ t: 'hurt', hearts });
        if (hearts === 0) return done(false, '기력이 다했습니다');
      }
    }
  }
  return done(false, '타수가 모자랐습니다');
}

/* ---------- 성장·재료 ---------- */
export const xpNeed = (level: number) => CONFIG.xp.needPerLevel * level;
export function addXp(avatar: { level: number; xp: number }, xp: number): number {
  avatar.xp += xp;
  let ups = 0;
  while (avatar.xp >= xpNeed(avatar.level)) {
    avatar.xp -= xpNeed(avatar.level);
    avatar.level++;
    ups++;
  }
  return ups;
}
export const canPay = (yarn: Yarn, cost: Partial<Yarn>) => (Object.keys(cost) as YarnColor[]).every((k) => yarn[k] >= (cost[k] ?? 0));
export function pay(yarn: Yarn, cost: Partial<Yarn>): void {
  for (const k of Object.keys(cost) as YarnColor[]) yarn[k] -= cost[k] ?? 0;
}
export const levelCost = (pet: Pet): Partial<Yarn> => ({ [PETS[pet.type].main]: CONFIG.pet.levelCost });
