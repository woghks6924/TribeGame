// Meshy 에서 직접 받은 아바타 GLB 하나를 앱용으로 다듬는다. (여러 개를 한꺼번에 하려면 meshy.mjs)
// 사용: node scripts/assets/prepare-avatar.mjs <받은 파일.glb> [출력 이름]
//   쓰는 파일: assets/models/<출력 이름>.glb   (기본 avatar_base_v1)
import { statSync } from 'node:fs';
import { SPEC_CLIPS, prepareModel } from './lib/prepare.mjs';

const [input, outName = 'avatar_base_v1'] = process.argv.slice(2);
if (!input) {
  console.error('사용: node scripts/assets/prepare-avatar.mjs <받은 파일.glb> [출력 이름]');
  process.exit(1);
}
const out = `assets/models/${outName}.glb`;
const r = await prepareModel(input, out);
const missing = SPEC_CLIPS.filter((c) => !r.clips.includes(c));
console.log(`${out} 저장. ${(r.bytes / 1024 / 1024).toFixed(2)}MB (원본 ${(statSync(input).size / 1024 / 1024).toFixed(1)}MB), 삼각형 ${r.tris}, 뼈 ${r.joints}개, 동작 ${r.clips.join(', ')}`);
if (missing.length) console.log(`아직 없는 동작: ${missing.join(', ')}`);
