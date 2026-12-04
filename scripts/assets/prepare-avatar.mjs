// Meshy 에서 받은 아바타 GLB 를 앱용으로 다듬는다.
// 사용: node scripts/assets/prepare-avatar.mjs <받은 파일.glb> [출력 이름]
//   예: node scripts/assets/prepare-avatar.mjs assets/models/avatar/Meshy_AI_..._animate.glb avatar_base_v1
//   쓰는 파일: assets/models/<출력 이름>.glb   (기본 avatar_base_v1)
//
// 하는 일 (docs/ASSET_SPEC.md 규격에 맞추기)
//   1. 애니메이션 이름을 규격 이름으로 바꾼다 (Running → run, Walking → walk, Idle_9 → idle ...)
//   2. 장비 소켓 빈 노드를 뼈에 붙인다 (socket_head, socket_back, socket_hip_R, socket_foot_L/R)
//   3. 재질을 무광 비닐로 (금속성 0). Meshy 기본값(금속 1)은 조명 없는 곳에서 검게 보인다
//   4. 텍스처를 1024 JPEG 로 줄인다 (2048 PNG 3장 10MB → 1MB 안팎)
// 키(1.8m)는 앱이 불러올 때 맞춘다. Meshy 파일은 뼈 단위가 cm 라 파일에서 맞추면 꼬이기 쉽다.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';

const [input, outName = 'avatar_base_v1'] = process.argv.slice(2);
if (!input) {
  console.error('사용: node scripts/assets/prepare-avatar.mjs <받은 파일.glb> [출력 이름]');
  process.exit(1);
}

/** Meshy·Mixamo 애니메이션 이름 → 규격 이름. 처음 보는 이름은 소문자로만 바꾸고 경고한다. */
const CLIP_RULES = [
  [/^idle/i, 'idle'],
  [/^walk/i, 'walk'],
  [/^run/i, 'run'],
  [/punch|kick|attack|slash/i, 'attack'],
  [/hit|react|flinch|impact/i, 'hit'],
  [/victory|win|cheer|celebrat|jump/i, 'win'],
  [/defeat|lose|sad|death|die/i, 'lose'],
];
const SPEC_CLIPS = ['idle', 'walk', 'run', 'attack', 'hit', 'win', 'lose'];

/** 소켓: [이름, 붙일 뼈, 뼈 기준 위치(cm, Mixamo 뼈 단위)] */
const SOCKETS = [
  ['socket_head', 'mixamorig:Head', [0, 15, 0]],
  ['socket_back', 'mixamorig:Spine2', [0, 0, -12]],
  ['socket_hip_R', 'mixamorig:Hips', [-14, -6, 6]],
  ['socket_foot_L', 'mixamorig:LeftFoot', [0, 0, 0]],
  ['socket_foot_R', 'mixamorig:RightFoot', [0, 0, 0]],
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const root = doc.getRoot();

// 1. 애니메이션 이름
const used = new Set();
for (const a of root.listAnimations()) {
  const before = a.getName();
  const rule = CLIP_RULES.find(([re]) => re.test(before));
  let name = rule ? rule[1] : before.toLowerCase();
  if (used.has(name)) name = `${name}_${used.size}`;
  used.add(name);
  a.setName(name);
  console.log(`애니메이션 ${before} → ${name}${rule ? '' : '  (규격에 없는 이름)'}`);
}
const missing = SPEC_CLIPS.filter((c) => !used.has(c));
if (missing.length) console.log(`아직 없는 동작: ${missing.join(', ')}`);

// 2. 소켓
const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
for (const [name, bone, at] of SOCKETS) {
  const parent = byName.get(bone);
  if (!parent) {
    console.warn(`뼈 ${bone} 이 없어 ${name} 을 붙이지 못했습니다`);
    continue;
  }
  if (byName.has(name)) continue;
  parent.addChild(doc.createNode(name).setTranslation(at));
}

// 3. 재질
for (const m of root.listMaterials()) m.setMetallicFactor(0);

// 4. 텍스처
await doc.transform(
  dedup(),
  // 소켓은 내용 없는 빈 노드라 keepLeaves 가 없으면 지워진다.
  prune({ keepLeaves: true }),
  textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [1024, 1024], quality: 88 }),
);

mkdirSync('assets/models', { recursive: true });
const out = `assets/models/${outName}.glb`;
await io.write(out, doc);
let tris = 0;
for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
console.log(`${out} 저장. ${(statSync(out).size / 1024 / 1024).toFixed(2)}MB (원본 ${(statSync(input).size / 1024 / 1024).toFixed(1)}MB), 삼각형 ${tris}, 뼈 ${root.listSkins()[0]?.listJoints().length ?? 0}개`);
