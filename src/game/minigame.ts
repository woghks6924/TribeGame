import { CONFIG } from './config';
import { seeded } from './rng';
import type { Pet } from './types';

/**
 * 미니게임 "실뭉치 달리기": 달리면서 좌우 문 중 하나를 골라 실뭉치를 불리고, 끝에서 보스에게 던진다.
 * 여기에는 규칙만 있다(스테이지 구성, 문 계산, 승패). 화면은 src/ui/MiniGame.tsx.
 */
export type Gate = { kind: 'add' | 'mul' | 'sub'; n: number };
export type MiniStage = { stage: number; rows: [Gate, Gate][]; bossHp: number; boss: 'bug' | 'hidden' };

export const applyGate = (count: number, g: Gate) => (g.kind === 'add' ? count + g.n : g.kind === 'mul' ? count * g.n : Math.max(0, count - g.n));
export const gateLabel = (g: Gate) => (g.kind === 'add' ? `+${g.n}` : g.kind === 'mul' ? `×${g.n}` : `−${g.n}`);

/** 시작할 때 데리고 가는 실뭉치 수. 레벨과 펫 레벨이 올려준다(달려서 큰 만큼 미니게임도 쉬워진다). */
export const miniStartCount = (level: number, pet: Pet | null) => CONFIG.mini.baseCount + level + (pet ? pet.lv : 0);

/** 스테이지 번호가 같으면 누구에게나 같은 길이 나온다. */
export function miniStage(stage: number): MiniStage {
  const M = CONFIG.mini;
  const r = seeded(stage * 7919 + 13);
  const n = M.rows + Math.min(M.extraRowsMax, Math.floor(stage / 2));
  const rows: [Gate, Gate][] = [];
  let muls = 0;
  for (let i = 0; i < n; i++) {
    const big = 2 + Math.floor(r() * (3 + stage / 2));
    let good: Gate = { kind: 'add', n: big };
    // 곱하기 문은 스테이지에 두 번까지. 첫 줄에는 두지 않는다(시작 수가 작아서 의미가 없다).
    if (i > 0 && muls < 2 && r() < 0.28) {
      good = { kind: 'mul', n: 2 };
      muls++;
    }
    const roll = r();
    const other: Gate = roll < 0.45 ? { kind: 'add', n: Math.max(1, Math.floor(big / 2)) } : roll < 0.8 ? { kind: 'sub', n: 1 + Math.floor(r() * (2 + stage / 3)) } : { kind: 'add', n: big + 1 + Math.floor(r() * 3) };
    rows.push(r() < 0.5 ? [good, other] : [other, good]);
  }
  // 기준 인원이 매번 더 나은 문을 골랐을 때의 수를 재고, 그 일부를 보스 체력으로 삼는다.
  let best = M.baseCount + 1 + Math.floor(stage / 2);
  for (const [a, b] of rows) best = Math.max(applyGate(best, a), applyGate(best, b));
  const ratio = Math.min(M.bossRatioMax, M.bossRatio + stage * M.bossRatioStep);
  return { stage, rows, bossHp: Math.max(3, Math.round(best * ratio)), boss: stage % M.bigBossEvery === 0 ? 'hidden' : 'bug' };
}

/** lanes[i] 가 0이면 왼쪽 문, 1이면 오른쪽 문. 끝까지 간 뒤의 실뭉치 수(0이 되면 그 자리에서 끝). */
export function miniRun(stage: MiniStage, start: number, lanes: (0 | 1)[]): number {
  let count = start;
  for (let i = 0; i < stage.rows.length && count > 0; i++) count = applyGate(count, stage.rows[i][lanes[i] ?? 0]);
  return count;
}
export const miniWin = (stage: MiniStage, count: number) => count >= stage.bossHp;

/* ---------- 무한 달리기 ---------- */
/** 출발 후 t초의 속도(m/s). 10초마다 빨라지고 최대치가 있다. */
export const endlessSpeed = (t: number) => Math.min(CONFIG.endless.maxSpeed, CONFIG.endless.speed + Math.floor(t / 10) * CONFIG.endless.speedUpPer10s);
/** 거리 d(m)에서 다음 장애물 줄까지의 간격. 멀리 갈수록 촘촘해진다. */
export const endlessGap = (d: number) => Math.max(CONFIG.endless.minGapM, CONFIG.endless.gapM - d / 250);
export const endlessScore = (meters: number, yarns: number) => Math.floor(meters) + yarns * CONFIG.endless.yarnScore;
export const endlessLint = (score: number) => Math.min(CONFIG.endless.lintCap, Math.floor(score / CONFIG.endless.lintPer));
