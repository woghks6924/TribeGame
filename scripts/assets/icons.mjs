// 힉스필드 아이콘·배경 이미지(assets/raw)를 앱용으로 다듬는다. Meshy 는 쓰지 않는다.
// 사용: node scripts/assets/icons.mjs
//
//   icon → assets/icons/<id>.png   256×256 투명 PNG. 배경을 지우고, 그림을 가운데 208px 안에 맞춘다(규격 safeArea).
//   ui (bg_*) → assets/ui/<id>.jpg  가로 1080 으로 줄인 배경
//   ui (ui_kit) → assets/ui/kit/<번호>.png  흰 배경 위 부품을 하나씩 잘라 투명 PNG 로
//
// 배경 지우기는 테두리 색에서 이어진 비슷한 색을 지우는 방식이다(밝고 단순한 배경용).
// 그림 안쪽에 배경과 같은 색이 있어도 테두리와 이어져 있지 않으면 남는다.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

const RAW = 'assets/raw';
const ICON = 256;
const SAFE = 208;
/** 배경으로 칠 색 거리(0~441). 클수록 많이 지운다. */
const TOL = 34;

/** 테두리에서 이어진 배경을 투명하게. 경계는 2px 부드럽게. */
async function cutout(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  // 배경색: 네 귀퉁이 평균
  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map(px);
  const bg = [0, 1, 2].map((c) => corners.reduce((s, p) => s + p[c], 0) / 4);
  const dist = (i) => {
    const p = px(i);
    return Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
  };
  const isBg = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop();
    if (isBg[i] || dist(i) > TOL) continue;
    isBg[i] = 1;
    const x = i % w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < w * (h - 1)) stack.push(i + w);
  }
  const alpha = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = isBg[i] ? 0 : 255;
  const soft = await sharp(alpha, { raw: { width: w, height: h, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer(); // blur 는 3채널로 돌려주므로 한 채널만
  return sharp(data, { raw: { width: w, height: h, channels: 3 } }).joinChannel(soft, { raw: { width: w, height: h, channels: 1 } }).png();
}

async function icon(src, out) {
  const cut = await (await cutout(src)).toBuffer();
  const trimmed = await sharp(cut).trim({ threshold: 1 }).toBuffer();
  const fit = await sharp(trimmed).resize(SAFE, SAFE, { fit: 'inside' }).toBuffer();
  const meta = await sharp(fit).metadata();
  await sharp({ create: { width: ICON, height: ICON, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: fit, left: Math.round((ICON - meta.width) / 2), top: Math.round((ICON - meta.height) / 2) }])
    .png()
    .toFile(out);
}

/** 흰 배경 위 부품들을 연결된 덩어리마다 잘라낸다. */
async function kit(src, dir) {
  const cutImg = await (await cutout(src)).raw().toBuffer({ resolveWithObject: true });
  const { data, info } = cutImg;
  const { width: w, height: h } = info;
  const seen = new Uint8Array(w * h);
  const boxes = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || data[s * 4 + 3] < 128) continue;
    let [x0, y0, x1, y1, n] = [w, h, 0, 0, 0];
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i / w) | 0;
      n++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j >= 0 && j < w * h && !seen[j] && data[j * 4 + 3] >= 128) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    if (n > 800) boxes.push([x0, y0, x1, y1]);
  }
  boxes.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const png = sharp(data, { raw: { width: w, height: h, channels: 4 } });
  for (const [k, [x0, y0, x1, y1]] of boxes.entries()) {
    const pad = 4;
    const left = Math.max(0, x0 - pad);
    const top = Math.max(0, y0 - pad);
    await png.clone().extract({ left, top, width: Math.min(w, x1 + pad) - left, height: Math.min(h, y1 + pad) - top }).png().toFile(`${dir}/${k + 1}.png`);
  }
  return boxes.length;
}

const manifest = JSON.parse(readFileSync('assets/raw-manifest.json', 'utf8'));
mkdirSync('assets/icons', { recursive: true });
mkdirSync('assets/ui/kit', { recursive: true });
let done = 0;
for (const item of manifest.items) {
  const src = `${RAW}/${item.file}`;
  if (!existsSync(src)) continue;
  if (item.kind === 'icon') {
    await icon(src, `assets/icons/${item.id}.png`);
    done++;
  } else if (item.kind === 'ui' && item.id === 'ui_kit') {
    console.log(`UI 부품 ${await kit(src, 'assets/ui/kit')}개 → assets/ui/kit/`);
  } else if (item.kind === 'ui') {
    await sharp(src).resize({ width: 1080, withoutEnlargement: true }).jpeg({ quality: 86 }).toFile(`assets/ui/${item.id}.jpg`);
    done++;
  }
}
console.log(`아이콘·배경 ${done}개 → assets/icons, assets/ui`);
