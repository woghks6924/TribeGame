// 오픈스트리트맵 원본(fetch.mjs 결과)을 게임용 타일로 굽는다.
// 사용: node scripts/osm/bake.mjs <이름> <남> <서> <북> <동>
//   예: node scripts/osm/bake.mjs seongsu 37.535 127.025 37.560 127.06
//   읽는 파일: data/osm/raw-<이름>.json   쓰는 파일: assets/map/<이름>.json
// 범위 안에 완전히 들어가는 500m 칸만 굽는다. 가장자리 칸은 데이터가 잘려 있을 수 있어서다.
//
// 좌표는 위경도 대신 '서울 중심(37.535, 127.02)에서 동쪽·북쪽으로 몇 m'인 정수로 저장한다.
// src/game/world.ts 의 SEOUL.center 와 같아야 한다. 바꾸면 모든 지역을 다시 굽는다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ORIGIN = { lat: 37.535, lng: 127.02 };
const M_LAT = 111_320;
const M_LNG = M_LAT * Math.cos((ORIGIN.lat * Math.PI) / 180);
const TILE_M = 500;
const CELL_M = 50;
const N = TILE_M / CELL_M;
/** 물가(파란 실)로 치는 거리. 물 면의 가장자리, 강·운하 중심선에서 */
const SHORE_M = 200;
/** 작은 천은 중심선에서 이만큼 */
const STREAM_SHORE_M = 120;

const args = process.argv.slice(2);
const [name, south, west, north, east] = [args[0], ...args.slice(1, 5).map(Number)];
if (!name || [south, west, north, east].some((v) => Number.isNaN(v))) {
  console.error('사용: node scripts/osm/bake.mjs <이름> <남> <서> <북> <동>');
  process.exit(1);
}
const raw = JSON.parse(readFileSync(`data/osm/raw-${name}.json`, 'utf8'));

const toM = (p) => [(p.lon - ORIGIN.lng) * M_LNG, (p.lat - ORIGIN.lat) * M_LAT];

/* ---------- 기하 도구 ---------- */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(pts[i], pts[a], pts[b]);
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
function segDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}
function lineDist(p, line) {
  let d = Infinity;
  for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(p, line[i], line[i + 1]));
  return d;
}
function inside(p, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const bboxOf = (pts) => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
const near = (b, p, pad) => p[0] >= b[0] - pad && p[0] <= b[2] + pad && p[1] >= b[1] - pad && p[1] <= b[3] + pad;
const same = (a, b) => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5;

/** 여러 조각으로 나뉜 바깥 경계를 끝점끼리 이어 닫힌 고리로 만든다. */
function stitch(parts) {
  const left = parts.map((p) => p.slice());
  const rings = [];
  while (left.length) {
    let ring = left.shift();
    let grew = true;
    while (grew && !same(ring[0], ring[ring.length - 1])) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const q = left[i];
        const end = ring[ring.length - 1];
        if (same(end, q[0])) ring = ring.concat(q.slice(1));
        else if (same(end, q[q.length - 1])) ring = ring.concat(q.slice(0, -1).reverse());
        else if (same(ring[0], q[q.length - 1])) ring = q.concat(ring.slice(1));
        else if (same(ring[0], q[0])) ring = q.slice().reverse().concat(ring.slice(1));
        else continue;
        left.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (ring.length >= 4 && same(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  return rings;
}

/** 사각형으로 다각형 자르기 (Sutherland–Hodgman) */
function clipRing(ring, x0, y0, x1, y1) {
  let pts = ring;
  const edges = [
    (p) => p[0] >= x0,
    (p) => p[0] <= x1,
    (p) => p[1] >= y0,
    (p) => p[1] <= y1,
  ];
  const cut = [
    (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])],
    (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])],
    (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0],
    (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1],
  ];
  for (let e = 0; e < 4 && pts.length; e++) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      const prev = pts[(i + pts.length - 1) % pts.length];
      const ci = edges[e](cur);
      const pi = edges[e](prev);
      if (ci) {
        if (!pi) out.push(cut[e](prev, cur));
        out.push(cur);
      } else if (pi) out.push(cut[e](prev, cur));
    }
    pts = out;
  }
  return pts.length >= 3 ? pts : null;
}

/** 사각형으로 선 자르기. 안에 든 구간들을 돌려준다. */
function clipLine(line, x0, y0, x1, y1) {
  const out = [];
  let cur = [];
  for (let i = 0; i < line.length - 1; i++) {
    const seg = clipSeg(line[i], line[i + 1], x0, y0, x1, y1);
    if (!seg) {
      if (cur.length > 1) out.push(cur);
      cur = [];
      continue;
    }
    if (cur.length && same(cur[cur.length - 1], seg[0])) cur.push(seg[1]);
    else {
      if (cur.length > 1) out.push(cur);
      cur = [seg[0], seg[1]];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}
function clipSeg(a, b, x0, y0, x1, y1) {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  for (const [p, q] of [
    [-dx, a[0] - x0],
    [dx, x1 - a[0]],
    [-dy, a[1] - y0],
    [dy, y1 - a[1]],
  ]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return [
    [a[0] + dx * t0, a[1] + dy * t0],
    [a[0] + dx * t1, a[1] + dy * t1],
  ];
}

/* ---------- 원본에서 종류별로 추리기 ---------- */
function areaKind(t) {
  if (t.natural === 'water') return 'water';
  if (t.leisure === 'track') return 'track';
  if (t.leisure === 'pitch') return 'pitch';
  if (t.landuse === 'forest' || t.natural === 'wood' || t.natural === 'scrub') return 'forest';
  if (t.leisure === 'park' || t.landuse === 'grass' || t.landuse === 'recreation_ground') return 'park';
  return null;
}
const areas = []; // { kind, ring, box }
const rivers = []; // 강·운하 중심선
const streams = []; // 작은 천 중심선
const paths = [];
for (const el of raw.elements) {
  const t = el.tags ?? {};
  if (el.type === 'way' && el.geometry) {
    const pts = el.geometry.map(toM);
    const closed = pts.length >= 4 && same(pts[0], pts[pts.length - 1]);
    const kind = areaKind(t);
    if (kind && closed) areas.push({ kind, ring: simplify(pts, 3) });
    else if (t.waterway === 'river' || t.waterway === 'canal') rivers.push(simplify(pts, 5));
    else if (t.waterway === 'stream') streams.push(simplify(pts, 5));
    else if (t.highway || (t.leisure === 'track' && !closed)) paths.push(simplify(pts, 4));
  } else if (el.type === 'relation' && el.members) {
    const kind = areaKind(t);
    if (!kind) continue;
    const outer = el.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry.map(toM));
    for (const ring of stitch(outer)) areas.push({ kind, ring: simplify(ring, 3) });
  }
}
for (const a of areas) a.box = bboxOf(a.ring);
const waters = areas.filter((a) => a.kind === 'water');
const riverBoxes = rivers.map(bboxOf);
const streamBoxes = streams.map(bboxOf);

function zoneAt(p) {
  const hit = (kind) => areas.some((a) => a.kind === kind && near(a.box, p, 0) && inside(p, a.ring));
  if (hit('water')) return 'w';
  if (hit('track')) return 't';
  if (hit('forest')) return 'g';
  if (hit('park') || hit('pitch')) return 'p';
  const shore =
    waters.some((a) => near(a.box, p, SHORE_M) && lineDist(p, a.ring) <= SHORE_M) ||
    rivers.some((l, i) => near(riverBoxes[i], p, SHORE_M) && lineDist(p, l) <= SHORE_M) ||
    streams.some((l, i) => near(streamBoxes[i], p, STREAM_SHORE_M) && lineDist(p, l) <= STREAM_SHORE_M);
  return shore ? 'b' : 'o';
}

/* ---------- 굽기 ---------- */
const [bx0, by0] = toM({ lat: south, lon: west });
const [bx1, by1] = toM({ lat: north, lon: east });
const round = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
const tiles = {};
const count = { o: 0, b: 0, p: 0, g: 0, t: 0, w: 0 };
for (let tx = Math.ceil(bx0 / TILE_M); (tx + 1) * TILE_M <= bx1; tx++) {
  for (let ty = Math.ceil(by0 / TILE_M); (ty + 1) * TILE_M <= by1; ty++) {
    const x0 = tx * TILE_M;
    const y0 = ty * TILE_M;
    const x1 = x0 + TILE_M;
    const y1 = y0 + TILE_M;
    let zones = '';
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const z = zoneAt([x0 + (i + 0.5) * CELL_M, y0 + (j + 0.5) * CELL_M]);
        zones += z;
        count[z]++;
      }
    }
    const tileBox = [x0, y0, x1, y1];
    const overlaps = (b) => b[0] <= x1 && b[2] >= x0 && b[1] <= y1 && b[3] >= y0;
    const shapes = [];
    for (const a of areas) {
      if (!overlaps(a.box)) continue;
      const c = clipRing(a.ring, ...tileBox);
      if (c) shapes.push({ k: a.kind, r: round(simplify(c.concat([c[0]]), 1)).slice(0, -1) });
    }
    const cutLines = (lines) => lines.flatMap((l) => clipLine(l, ...tileBox)).map(round).filter((l) => l.length > 1);
    tiles[`${tx}_${ty}`] = { zones, paths: cutLines(paths), streams: cutLines(streams), shapes };
  }
}

const out = {
  origin: ORIGIN,
  tileM: TILE_M,
  cellM: CELL_M,
  name,
  bbox: [south, west, north, east],
  source: '© OpenStreetMap contributors (ODbL)',
  tiles,
};
mkdirSync('assets/map', { recursive: true });
const file = `assets/map/${name}.json`;
writeFileSync(file, JSON.stringify(out));
const total = Object.values(count).reduce((a, b) => a + b, 0) || 1;
const pct = (k) => `${Math.round((count[k] / total) * 100)}%`;
console.log(`${file} 저장. 타일 ${Object.keys(tiles).length}개, ${(JSON.stringify(out).length / 1024).toFixed(0)}KB`);
console.log(`  도심 ${pct('o')} · 물가 ${pct('b')} · 공원 ${pct('p')} · 산·숲 ${pct('g')} · 트랙 ${pct('t')} · 물 위 ${pct('w')}`);
