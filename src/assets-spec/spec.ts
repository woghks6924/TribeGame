/**
 * 에셋 교체 규격. 그레이박스 모델과 나중에 들어올 생성 에셋이 똑같이 지킨다.
 * 설명과 이유는 docs/ASSET_SPEC.md 에 있다. 숫자를 바꾸면 그 문서도 같이 고친다.
 * 단위는 미터, 원점은 발바닥 중앙, +Z가 정면, +Y가 위.
 */
export const ASSET_SPEC = {
  avatar: { height: 1.8, headRatio: 0.33, maxTriangles: 15_000, textureSize: 1024 },
  pet: { height: 0.7, length: 0.9, maxTriangles: 8_000, textureSize: 512 },
  monster: { height: 1.1, hiddenHeight: 1.6, maxTriangles: 8_000, textureSize: 512 },
  /** 장비가 붙는 자리. 모델 파일 안에 같은 이름의 빈 노드로 들어 있어야 한다. */
  sockets: ['socket_head', 'socket_back', 'socket_hip_R', 'socket_foot_L', 'socket_foot_R'] as const,
  /** 애니메이션 클립 이름. 아바타·펫·몬스터 공통. */
  /** sit·sleep: 내 방에서 쉬는 자세. 없는 모델은 idle 로 대신한다. */
  clips: ['idle', 'walk', 'run', 'attack', 'hit', 'win', 'lose', 'sit', 'sleep'] as const,
  icon: { size: 256, safeArea: 208, format: 'png' },
  card: { width: 1080, height: 1920 },
  file: { format: 'glb', naming: '<종류>_<이름>_v<번호>.glb' },
} as const;

export type Socket = (typeof ASSET_SPEC.sockets)[number];
export type Clip = (typeof ASSET_SPEC.clips)[number];

/** 고를 수 있는 아바타. 모양만 다르고 능력은 같다. 파일은 src/three/modelFiles.ts, 초상화는 assets/portraits/char_<id>.jpg */
export const AVATAR_SKINS = [
  { id: 'base', name: '곰' },
  { id: 'shiba', name: '시바' },
  { id: 'cat', name: '고양이' },
  { id: 'rabbit', name: '토끼' },
  { id: 'lion', name: '사자' },
  { id: 'retriever', name: '리트리버' },
  { id: 'panda', name: '판다' },
] as const;
export type AvatarSkin = (typeof AVATAR_SKINS)[number]['id'];
