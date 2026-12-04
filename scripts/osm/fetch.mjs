// 오픈스트리트맵에서 한 구역의 지형 원본을 받아 data/osm/raw-<이름>.json 으로 저장한다.
// 사용: node scripts/osm/fetch.mjs banpo 37.495 126.975 37.530 127.030   (이름 남 서 북 동)
// Node 18 이상. 아직 실제로 돌려보지 못한 초안이다. 처음 돌릴 때 결과를 눈으로 확인한다.
// 좁은 구역 시험용이다. 서울 전체는 docs/MAP_DATA.md 의 '서울 전체' 방법을 쓴다.
import { mkdirSync, writeFileSync } from 'node:fs';

const [name, south, west, north, east] = process.argv.slice(2);
if (!name || [south, west, north, east].some((v) => Number.isNaN(Number(v)))) {
  console.error('사용: node scripts/osm/fetch.mjs <이름> <남> <서> <북> <동>');
  process.exit(1);
}
const box = `(${south},${west},${north},${east})`;
const query = `
[out:json][timeout:180];
(
  way["waterway"~"^(river|stream|canal)$"]${box};
  way["natural"="water"]${box};
  relation["natural"="water"]${box};
  way["leisure"~"^(park|track|pitch)$"]${box};
  way["landuse"~"^(forest|grass|recreation_ground)$"]${box};
  way["natural"~"^(wood|scrub)$"]${box};
  way["highway"~"^(footway|cycleway|path|pedestrian|steps|living_street|residential|tertiary|secondary|primary)$"]${box};
);
out geom;`;

const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'data=' + encodeURIComponent(query),
});
if (!res.ok) {
  console.error(`받기 실패: ${res.status} ${res.statusText}. 잠시 뒤 다시 하거나 구역을 줄인다.`);
  process.exit(1);
}
const json = await res.json();
mkdirSync('data/osm', { recursive: true });
const file = `data/osm/raw-${name}.json`;
writeFileSync(file, JSON.stringify(json));
const count = (k, re) => json.elements.filter((e) => e.tags && re.test(e.tags[k] ?? '')).length;
console.log(`${file} 저장. 요소 ${json.elements.length}개`);
console.log(`  물길 ${count('waterway', /./)} · 공원/트랙 ${count('leisure', /./)} · 길 ${count('highway', /./)}`);
