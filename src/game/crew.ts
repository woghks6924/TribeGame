import { CONFIG, MATE_NAMES, OPP_NAMES, THEME_ORDER } from './config';
import type { Member, Rand, ThemeId, Week } from './types';
import { CORRIDORS } from './world';

const member = (name: string): Member => ({ name, km: 0, minutes: 0, workouts: 0, areas: [] });

export function newWeek(n: number, rand: Rand): Week {
  const idx = ((n % THEME_ORDER.length) + THEME_ORDER.length) % THEME_ORDER.length;
  return {
    n,
    theme: THEME_ORDER[idx],
    oppName: OPP_NAMES[((n % OPP_NAMES.length) + OPP_NAMES.length) % OPP_NAMES.length],
    oppRate: 0.45 + rand() * 0.2,
    ours: [member('나'), ...MATE_NAMES.map(member)],
    opp: Array.from({ length: CONFIG.crew.size }, (_, i) => member(`상대 ${i + 1}`)),
    questDone: false,
  };
}

export function teamScore(team: Member[], theme: ThemeId): number {
  const sum = (f: (m: Member) => number) => team.reduce((s, m) => s + f(m), 0);
  if (theme === 'dist') return Math.round((sum((m) => m.km) / team.length) * 10) / 10;
  if (theme === 'part') return sum((m) => m.workouts);
  if (theme === 'explore') return sum((m) => m.areas.length);
  return Math.round(sum((m) => m.minutes) / team.length);
}

/**
 * 가짜 크루원·상대 크루의 하루. 서버가 생기면 이 함수는 사라지고
 * 실제 크루원 기록이 Week에 들어온다.
 */
export function simulateOthersDay(week: Week, rand: Rand): void {
  const act = (m: Member, rate: number) => {
    if (rand() >= rate) return;
    const kind = rand();
    m.workouts++;
    if (kind < 0.7) {
      const km = 3 + Math.floor(rand() * 8);
      const area = CORRIDORS[Math.floor(rand() * CORRIDORS.length)].id;
      m.km += km;
      m.minutes += km * 6;
      if (!m.areas.includes(area)) m.areas.push(area);
    } else if (kind < 0.85) {
      m.km += 5;
      m.minutes += 30;
    } else {
      m.minutes += 40;
    }
  };
  week.ours.slice(1).forEach((m) => act(m, CONFIG.crew.mateRate));
  week.opp.forEach((m) => act(m, week.oppRate));
}
