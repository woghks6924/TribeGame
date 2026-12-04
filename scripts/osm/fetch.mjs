// 오픈스트리트맵에서 한 구역의 지형 원본을 받아 data/osm/raw-<이름>.json 으로 저장한다.
// 사용: node scripts/osm/fetch.mjs <이름> <남> <서> <북> <동> [--roads]
//   예: node scripts/osm/fetch.mjs seongsu 37.535 127.025 37.560 127.06
//   --roads 를 붙이면 일반 도로까지 받는다(무겁다. 기본은 산책로·자전거길만).
// 좁은 구역 시험용이다. 서울 전체는 seoul.mjs 를 쓴다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { overpass, overpassQuery } from './lib/core.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const withRoads = process.argv.includes('--roads');
const [name, ...nums] = args;
const bbox = nums.slice(0, 4).map(Number);
if (!name || bbox.length < 4 || bbox.some((v) => Number.isNaN(v))) {
  console.error('사용: node scripts/osm/fetch.mjs <이름> <남> <서> <북> <동> [--roads]');
  process.exit(1);
}
console.log('요청 중... (최대 몇 분)');
const { json, host } = await overpass(overpassQuery(bbox, withRoads));
console.log(`받음: ${host}`);
mkdirSync('data/osm', { recursive: true });
const file = `data/osm/raw-${name}.json`;
writeFileSync(file, JSON.stringify(json));
const count = (k, re) => json.elements.filter((e) => e.tags && re.test(e.tags[k] ?? '')).length;
console.log(`${file} 저장. 요소 ${json.elements.length}개`);
console.log(`  물길 ${count('waterway', /./)} · 공원/트랙 ${count('leisure', /./)} · 길 ${count('highway', /./)}`);
