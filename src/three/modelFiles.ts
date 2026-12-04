/**
 * 앱에 묶는 3D 모델 파일. 아이폰은 Metro 가 에셋 번호로, 웹 미리보기는 esbuild 가 파일 주소로 바꾼다.
 * 새 모델은 scripts/assets/prepare-avatar.mjs 로 다듬어 assets/models 에 넣고 여기에 한 줄 더한다.
 */
import avatarBase from '../../assets/models/avatar_base_v1.glb';

export const MODEL_FILES = {
  avatar: avatarBase,
} as const;
