// 서울 전체를 자동으로 받고 굽는다. 칸마다 타일 파일을 하나씩 만든다(Supabase 에 올리는 용도).
//
// 사용: node scripts/osm/seoul.mjs [--paths-only] [--test] [--wait=10]
//   기본은 일반 도로까지 받는다. --paths-only 면 산책로·자전거길만.
//   --test 는 서울숲 일대 한 칸만 해본다(처음 돌릴 때 흐름 확인용).
//   --wait 은 칸 사이에 쉬는 초. 공용 서버 예의상 기본 10초.
//
// 하는 일
//   1. 서울특별시 경계를 받는다 (data/osm/seoul/boundary.json, 한 번만)
//   2. 서울을 4km 칸으로 나누고, 서울에 걸친 칸만 고른다 (약 70칸)
//   3. 칸마다: 300m 넉넉히 받기 → 그 칸의 500m 타일 64개 굽기 → data/tiles/<x>_<y>.json 으로 쓰기
//   4. 다 끝나면 data/tiles/index.json (타일 목록) 을 쓴다
//
// 중간에 끊겨도 다시 실행하면 끝난 칸은 건너뛴다(data/osm/seoul/done/). 처음부터 다시 하려면 data/osm/seoul 과 data/tiles 를 지운다.
// 걸리는 시간: 칸마다 받기 10~60초 + 쉬기. 전체 1~2시간.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { META, bakeTiles, extract, inside, overpass, overpassQuery, ringsOfRelation, sleep, toDeg, zoneSummary } from './lib/core.mjs';

const CHUNK_M = 4000;
const MARGIN_M = 300;
const withRoads = !process.argv.includes('--paths-only');
const testOnly = process.argv.includes('--test');
const waitS = Number(process.argv.find((a) => a.startsWith('--wait='))?.split('=')[1] ?? 10);

const WORK = 'data/osm/seoul';
const DONE = `${WORK}/done`;
const TILES = 'data/tiles';
for (const d of [WORK, DONE, TILES]) mkdirSync(d, { recursive: true });

/* 1. 서울 경계 */
const boundaryFile = `${WORK}/boundary.json`;
let rings;
if (existsSync(boundaryFile)) {
  rings = JSON.parse(readFileSync(boundaryFile, 'utf8'));
} else {
  console.log('서울특별시 경계를 받는 중...');
  const { json } = await overpass(`[out:json][timeout:120];
relation["boundary"="administrative"]["admin_level"="4"]["name"="서울특별시"];
out geom;`);
  const rel = json.elements.find((e) => e.type === 'relation');
  if (!rel) throw new Error('서울특별시 경계를 찾지 못했습니다');
  rings = ringsOfRelation(rel);
  if (!rings.length) throw new Error('서울 경계를 고리로 잇지 못했습니다');
  writeFileSync(boundaryFile, JSON.stringify(rings));
  await sleep(waitS * 1000);
}
const inSeoul = (p) => rings.some((r) => inside(p, r));
const all = rings.flat();
const bx0 = Math.min(...all.map((p) => p[0]));
const bx1 = Math.max(...all.map((p) => p[0]));
const by0 = Math.min(...all.map((p) => p[1]));
const by1 = Math.max(...all.map((p) => p[1]));

/* 2. 서울에 걸친 4km 칸 고르기: 칸 안 7×7 점 가운데 하나라도 서울이면 */
let chunks = [];
for (let cx = Math.floor(bx0 / CHUNK_M); cx * CHUNK_M < bx1; cx++) {
  for (let cy = Math.floor(by0 / CHUNK_M); cy * CHUNK_M < by1; cy++) {
    let hit = false;
    for (let i = 0; i <= 6 && !hit; i++) for (let j = 0; j <= 6 && !hit; j++) hit = inSeoul([(cx + i / 6) * CHUNK_M, (cy + j / 6) * CHUNK_M]);
    if (hit) chunks.push([cx, cy]);
  }
}
if (testOnly) chunks = [[0, 0]]; // 서울숲·성수·중랑천 하류·한강 (동쪽 0~4km, 북쪽 0~4km)
const left = chunks.filter(([cx, cy]) => !existsSync(`${DONE}/${cx}_${cy}`));
console.log(`서울 ${chunks.length}칸 가운데 남은 칸 ${left.length}개. 도로 ${withRoads ? '포함' : '빼고'}.`);

/* 3. 칸마다 받기·굽기 */
const started = Date.now();
let failed = 0;
for (const [n, [cx, cy]] of left.entries()) {
  const x0 = cx * CHUNK_M;
  const y0 = cy * CHUNK_M;
  const sw = toDeg(x0 - MARGIN_M, y0 - MARGIN_M);
  const ne = toDeg(x0 + CHUNK_M + MARGIN_M, y0 + CHUNK_M + MARGIN_M);
  const label = `[${n + 1}/${left.length}] 칸 ${cx}_${cy}`;
  try {
    const t0 = Date.now();
    const { json } = await overpass(overpassQuery([sw.lat, sw.lon, ne.lat, ne.lon], withRoads), (m) => console.log(m));
    const { tiles, count } = bakeTiles(extract(json), [x0, y0, x0 + CHUNK_M, y0 + CHUNK_M]);
    let bytes = 0;
    for (const [key, t] of Object.entries(tiles)) {
      const body = JSON.stringify(t);
      bytes += body.length;
      writeFileSync(`${TILES}/${key}.json`, body);
    }
    writeFileSync(`${DONE}/${cx}_${cy}`, `${new Date().toISOString()} ${json.elements.length}\n`);
    const per = (Date.now() - started) / (n + 1);
    const eta = Math.round((per * (left.length - n - 1)) / 60000);
    console.log(`${label}: 요소 ${json.elements.length}개 → 타일 ${Object.keys(tiles).length}개 ${(bytes / 1024).toFixed(0)}KB, ${((Date.now() - t0) / 1000).toFixed(0)}초. ${zoneSummary(count)}. 남은 시간 약 ${eta}분`);
  } catch (e) {
    failed++;
    console.warn(`${label}: 실패 (${e.message}). 다시 실행하면 이 칸부터 이어서 합니다.`);
  }
  if (n < left.length - 1) await sleep(waitS * 1000);
}

/* 4. 타일 목록 */
const keys = readdirSync(TILES)
  .filter((f) => /^-?\d+_-?\d+\.json$/.test(f))
  .map((f) => f.slice(0, -5))
  .sort();
writeFileSync(`${TILES}/index.json`, JSON.stringify({ ...META, name: 'seoul', roads: withRoads, updated: new Date().toISOString(), keys }));
console.log(`\n끝. 타일 ${keys.length}개, 목록 ${TILES}/index.json.${failed ? ` 실패한 칸 ${failed}개는 다시 실행하면 이어서 합니다.` : ''}`);
console.log('다음: node scripts/osm/upload.mjs 로 Supabase 에 올립니다.');
