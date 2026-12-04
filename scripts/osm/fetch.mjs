// 오픈스트리트맵에서 한 구역의 지형 원본을 받아 data/osm/raw-<이름>.json 으로 저장한다.
// 사용: node scripts/osm/fetch.mjs banpo 37.495 126.975 37.530 127.030   (이름 남 서 북 동)
//       뒤에 --roads 를 붙이면 일반 도로까지 받는다(무겁다. 기본은 산책로·자전거길만).
// Node 18 이상. 아직 실제로 돌려보지 못한 초안이다. 처음 돌릴 때 결과를 눈으로 확인한다.
// 좁은 구역 시험용이다. 서울 전체는 docs/MAP_DATA.md 의 '서울 전체' 방법을 쓴다.
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const withRoads = process.argv.includes('--roads');
const [name, south, west, north, east] = args;
if (!name || [south, west, north, east].some((v) => Number.isNaN(Number(v)))) {
  console.error('사용: node scripts/osm/fetch.mjs <이름> <남> <서> <북> <동>');
  process.exit(1);
}
const box = `(${south},${west},${north},${east})`;
const query = `
[out:json][timeout:180];
(
  way["waterway"~"^(river|stream|canal)$"]${box};
  // 큰 공원·숲·호수는 여러 조각을 묶은 relation 으로 들어 있는 경우가 많다(서울숲 등). 둘 다 받는다.
  wr["natural"="water"]${box};
  wr["leisure"~"^(park|track|pitch)$"]${box};
  wr["landuse"~"^(forest|grass|recreation_ground)$"]${box};
  wr["natural"~"^(wood|scrub)$"]${box};
  way["highway"~"^(${withRoads ? 'footway|cycleway|path|pedestrian|living_street|residential|tertiary|secondary|primary' : 'footway|cycleway|path|pedestrian'})$"]${box};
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 서버가 JSON 대신 보낸 오류 문서에서 이유 한 줄을 뽑는다. */
const reason = (text) => (text.match(/<remark>([\s\S]*?)<\/remark>/)?.[1] ?? text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 200);

let json = null;
for (const url of SERVERS) {
  const host = new URL(url).host;
  for (let attempt = 1; attempt <= 2 && !json; attempt++) {
    try {
      console.log(`${host}에 요청 중... (최대 3분)`);
      const res = await fetch(url, { method: 'POST', headers, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(200_000) });
      const text = await res.text();
      if (res.ok && text.trimStart().startsWith('{')) {
        json = JSON.parse(text);
        console.log(`받음: ${host}`);
        break;
      }
      console.warn(`${host}: ${res.status} ${reason(text) || res.statusText}`);
      // 서버가 바쁠 때(429, 502, 503, 504)는 잠깐 쉬고 한 번 더 해본다.
      if (attempt === 1 && [429, 502, 503, 504].includes(res.status)) {
        console.warn('15초 뒤 다시 해봅니다.');
        await sleep(15_000);
        continue;
      }
      break;
    } catch (e) {
      console.warn(`${host}: ${e.message}`);
      break;
    }
  }
  if (json) break;
  console.warn('다음 서버로 넘어갑니다.');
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
