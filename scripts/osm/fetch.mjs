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

// Overpass 서버는 누가 요청하는지 밝히지 않으면(User-Agent) 406으로 거절한다.
// 한 곳이 막히면 다음 서버로 넘어간다.
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const headers = {
  'Content-Type': 'application/x-www-form-urlencoded',
  Accept: 'application/json',
  'User-Agent': 'TribeGame-map-bake/0.1 (https://github.com/woghks6924/TribeGame)',
};
let json = null;
for (const url of SERVERS) {
  try {
    const res = await fetch(url, { method: 'POST', headers, body: 'data=' + encodeURIComponent(query) });
    if (res.ok) {
      json = await res.json();
      console.log(`받음: ${new URL(url).host}`);
      break;
    }
    console.warn(`${new URL(url).host}: ${res.status} ${res.statusText}. 다음 서버로 넘어갑니다.`);
  } catch (e) {
    console.warn(`${new URL(url).host}: ${e.message}. 다음 서버로 넘어갑니다.`);
  }
}
if (!json) {
  console.error('모든 서버에서 받지 못했습니다. 잠시 뒤 다시 하거나 구역을 줄입니다.');
  process.exit(1);
}
mkdirSync('data/osm', { recursive: true });
const file = `data/osm/raw-${name}.json`;
writeFileSync(file, JSON.stringify(json));
const count = (k, re) => json.elements.filter((e) => e.tags && re.test(e.tags[k] ?? '')).length;
console.log(`${file} 저장. 요소 ${json.elements.length}개`);
console.log(`  물길 ${count('waterway', /./)} · 공원/트랙 ${count('leisure', /./)} · 길 ${count('highway', /./)}`);
