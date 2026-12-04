import { lineLengthM, moveMeters, pointAtM } from '../game/geo';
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

/** 개발용 조이스틱이 가리키는 방향. x는 동쪽, y는 북쪽, 크기는 0~1. */
export const joystick = { x: 0, y: 0, run: false };

/**
 * 개발용 조이스틱 이동. 실제 위치 대신 화면의 조이스틱으로 캐릭터를 움직여 탐험의 느낌을 본다.
 * 걷기는 시속 4km, 달리기는 시속 9km로 치되 화면에서는 30배 빠르게 움직인다.
 */
export function joystickLocation(startAt: LatLng): LocationSource {
  return {
    async start(onFix) {
      let pos = startAt;
      joystick.x = 0;
      joystick.y = 0;
      onFix({ pos, speedKmh: 0 });
      let moving = false;
      const timer = setInterval(() => {
        const mag = Math.hypot(joystick.x, joystick.y);
        if (mag < 0.15) {
          // 손을 떼면 한 번 '멈춤'을 알린다. 캐릭터가 제자리 동작으로 돌아간다.
          if (moving) onFix({ pos, speedKmh: 0 });
          moving = false;
          return;
        }
        moving = true;
        const speedKmh = joystick.run ? 9 : 4;
        const stepM = (speedKmh / 3.6) * 0.1 * 30;
        pos = moveMeters(pos, (joystick.x / mag) * stepM, (joystick.y / mag) * stepM);
        onFix({ pos, speedKmh });
      }, 100);
      return () => clearInterval(timer);
    },
  };
}
