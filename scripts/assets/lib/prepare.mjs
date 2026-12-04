// 받은 GLB 를 앱용으로 다듬는 공용 함수. prepare-avatar.mjs 와 meshy.mjs 가 쓴다.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress } from '@gltf-transform/functions';
import { mkdirSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import sharp from 'sharp';

/** Meshy·Mixamo 애니메이션 이름 → 규격 이름 (이름으로 알아볼 때) */
const CLIP_RULES = [
  [/^idle/i, 'idle'],
  [/^walk/i, 'walk'],
  [/^run/i, 'run'],
  [/punch|kick|attack|slash/i, 'attack'],
  [/hit|react|flinch|impact/i, 'hit'],
  [/victory|win|cheer|celebrat|jump/i, 'win'],
  [/defeat|lose|sad|death|die/i, 'lose'],
  [/sit/i, 'sit'],
  [/sleep|lying|laying/i, 'sleep'],
];
/** sit·sleep: 내 방에서 쉬는 자세 */
export const SPEC_CLIPS = ['idle', 'walk', 'run', 'attack', 'hit', 'win', 'lose', 'sit', 'sleep'];

/** 장비 소켓: [이름, 붙일 뼈, 뼈 기준 위치(미터, 키 1.8m 기준)] */
const SOCKETS = [
  ['socket_head', 'mixamorig:Head', [0, 0.15, 0]],
  ['socket_back', 'mixamorig:Spine2', [0, 0, -0.12]],
  ['socket_hip_R', 'mixamorig:Hips', [-0.14, -0.06, 0.06]],
  ['socket_foot_L', 'mixamorig:LeftFoot', [0, 0, 0]],
  ['socket_foot_R', 'mixamorig:RightFoot', [0, 0, 0]],
];

/** 뼈가 놓인 단위의 배율. 웹에서 받은 Mixamo 는 0.01(cm), Meshy API 는 1(m). */
function worldScale(node) {
  const m = node.getWorldMatrix();
  return Math.hypot(m[0], m[1], m[2]) || 1;
}

/**
 * 소켓을 붙이거나 이미 있으면 위치를 다시 맞춘다. 뼈 단위가 달라도 같은 자리에 오도록 미터 값을 뼈 배율로 나눈다.
 * 모델 키가 1.8m 와 다르면 그 비율도 곱한다(앱이 불러올 때 1.8m 로 맞추므로).
 */
export function placeSockets(doc) {
  const root = doc.getRoot();
  const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
  const head = byName.get('mixamorig:Head');
  const foot = byName.get('mixamorig:LeftFoot');
  const height = head && foot ? Math.max(0.3, (head.getWorldTranslation()[1] - foot.getWorldTranslation()[1]) * 1.25) : 1.8;
  let n = 0;
  for (const [name, bone, at] of SOCKETS) {
    const parent = byName.get(bone);
    if (!parent) continue;
    const k = height / 1.8 / worldScale(parent);
    const pos = at.map((v) => v * k);
    const node = byName.get(name) ?? doc.createNode(name);
    if (!node.getParentNode()) parent.addChild(node);
    node.setTranslation(pos);
    n++;
  }
  return n;
}

/**
 * input GLB → output GLB
 *  clipNames: 동작을 순서대로 이 이름으로 바꾼다(Meshy 에 동작 ID 를 순서대로 요청했을 때). 없으면 이름으로 알아본다.
 *  sockets:   뼈가 있으면 장비 소켓을 붙인다.
 *  textureSize: 텍스처 한 변 크기. 캐릭터 1024, 펫·몬스터 512, 소품 512.
 * 재질은 무광(금속성 0)으로 바꾼다. 키·크기는 앱이 불러올 때 맞추므로 건드리지 않는다.
 */
export async function prepareModel(input, output, { clipNames, sockets = true, textureSize = 1024, log = console.log } = {}) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(input);
  const root = doc.getRoot();

  const anims = root.listAnimations();
  const used = new Set();
  anims.forEach((a, i) => {
    const before = a.getName();
    let name = clipNames?.[i];
    if (!name) {
      const rule = CLIP_RULES.find(([re]) => re.test(before));
      name = rule ? rule[1] : before.toLowerCase().replace(/\s+/g, '_');
    }
    if (used.has(name)) name = `${name}_${i}`;
    used.add(name);
    a.setName(name);
    if (before !== name) log(`  동작 ${before} → ${name}`);
  });

  if (sockets && root.listSkins().length) placeSockets(doc);
  for (const m of root.listMaterials()) m.setMetallicFactor(0);

  await doc.transform(
    dedup(),
    // 소켓은 내용 없는 빈 노드라 keepLeaves 가 없으면 지워진다.
    prune({ keepLeaves: true }),
    textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [textureSize, textureSize], quality: 88 }),
  );
  mkdirSync(dirname(output), { recursive: true });
  await io.write(output, doc);

  let tris = 0;
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  return {
    bytes: statSync(output).size,
    tris,
    joints: root.listSkins()[0]?.listJoints().length ?? 0,
    clips: root.listAnimations().map((a) => a.getName()),
  };
}
