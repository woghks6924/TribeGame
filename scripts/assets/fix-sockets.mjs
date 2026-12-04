// 이미 만든 캐릭터 GLB 의 소켓 위치만 다시 맞춘다(텍스처·동작은 그대로).
// 사용: node scripts/assets/fix-sockets.mjs assets/models/avatar_cat_v1.glb ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { placeSockets } from './lib/prepare.mjs';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  const n = placeSockets(doc);
  await io.write(file, doc);
  console.log(`${file}: 소켓 ${n}개`);
}
