import type { LocationSource } from './liveLocation';

/** 웹 미리보기에서는 실제 위치를 받지 않는다. 가상 이동만 쓴다. */
export const deviceLocation: LocationSource | null = null;
