import { lineLengthM, pointAtM } from '../game/geo';
import type { LatLng } from '../game';

export type Fix = { pos: LatLng; speedKmh: number | null };
export type Stop = () => void;
/** 실시간 탐험에 위치를 대주는 문. onEnd는 더 이상 위치가 오지 않을 때(권한 거부, 가상 이동 종료) 한 번 불린다. */
export interface LocationSource {
  start(onFix: (f: Fix) => void, onEnd: (message: string) => void): Promise<Stop>;
}

/**
 * 개발용 가상 이동. 정해진 길을 일정한 속도로 따라간다.
 * 기다리지 않도록 시간을 20배로 돌린다(0.7초마다 20초어치 이동).
 */
export function simulatedLocation(route: LatLng[], speedKmh: number): LocationSource {
  return {
    async start(onFix, onEnd) {
      const total = lineLengthM(route);
      const stepM = (speedKmh / 3.6) * 20;
      let m = 0;
      const timer = setInterval(() => {
        m += stepM;
        onFix({ pos: pointAtM(route, Math.min(m, total)), speedKmh });
        if (m >= total) {
          clearInterval(timer);
          onEnd('가상 이동이 끝났습니다.');
        }
      }, 700);
      onFix({ pos: route[0], speedKmh });
      return () => clearInterval(timer);
    },
  };
}
