import * as Location from 'expo-location';
import type { LocationSource } from './liveLocation';

/** 아이폰의 실제 위치. 앱을 보고 있는 동안만 받는다(백그라운드 추적 없음). */
export const deviceLocation: LocationSource | null = {
  async start(onFix, onEnd) {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      onEnd('위치 권한이 없습니다. 설정에서 위치 접근을 허용해 주세요.');
      return () => {};
    }
    const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 2000 }, (loc) => {
      const v = loc.coords.speed;
      onFix({ pos: { lat: loc.coords.latitude, lng: loc.coords.longitude }, speedKmh: v !== null && v >= 0 ? v * 3.6 : null });
    });
    return () => sub.remove();
  },
};
