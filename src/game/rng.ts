import type { Rand } from './types';

/** 씨앗이 같으면 같은 수열. 날짜를 씨앗으로 써서 모두에게 같은 지도를 만든다. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
