// fetch.mjs 로 받은 한 구역을 앱에 함께 묶을 지역 파일 하나로 굽는다.
// 사용: node scripts/osm/bake.mjs <이름> <남> <서> <북> <동>     (fetch 와 같은 범위)
//   읽는 파일: data/osm/raw-<이름>.json   쓰는 파일: assets/map/<이름>.json
// 범위 안에 완전히 들어가는 500m 칸만 굽는다. 가장자리 칸은 데이터가 잘려 있을 수 있어서다.
// 서울 전체는 seoul.mjs 가 칸마다 파일을 따로 만든다(Supabase 에 올리는 용도).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { META, bakeTiles, extract, toM, zoneSummary } from './lib/core.mjs';

const [name, ...nums] = process.argv.slice(2);
const [south, west, north, east] = nums.map(Number);
if (!name || [south, west, north, east].some((v) => Number.isNaN(v))) {
  console.error('사용: node scripts/osm/bake.mjs <이름> <남> <서> <북> <동>');
  process.exit(1);
}
const raw = JSON.parse(readFileSync(`data/osm/raw-${name}.json`, 'utf8'));
const [x0, y0] = toM({ lat: south, lon: west });
const [x1, y1] = toM({ lat: north, lon: east });
const { tiles, count } = bakeTiles(extract(raw), [x0, y0, x1, y1]);
const out = { ...META, name, bbox: [south, west, north, east], tiles };
mkdirSync('assets/map', { recursive: true });
const file = `assets/map/${name}.json`;
writeFileSync(file, JSON.stringify(out));
console.log(`${file} 저장. 타일 ${Object.keys(tiles).length}개, ${(JSON.stringify(out).length / 1024).toFixed(0)}KB`);
console.log(`  ${zoneSummary(count)}`);
