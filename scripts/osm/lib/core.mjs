// 오픈스트리트맵 받기·굽기 공용 모듈. fetch.mjs, bake.mjs, seoul.mjs 가 함께 쓴다.
//
// 좌표는 위경도 대신 '서울 중심(37.535, 127.02)에서 동쪽·북쪽으로 몇 m'다.
// src/game/mapData.ts 의 MAP_ORIGIN·TILE_M·CELL_M 과 같아야 한다. 바꾸면 모든 지역을 다시 굽는다.

export const ORIGIN = { lat: 37.535, lng: 127.02 };
const M_LAT = 111_320;
const M_LNG = M_LAT * Math.cos((ORIGIN.lat * Math.PI) / 180);
export const TILE_M = 500;
export const CELL_M = 50;
const N = TILE_M / CELL_M;
/** 물가(파란 실)로 치는 거리. 물 면의 가장자리, 강·운하 중심선에서 */
const SHORE_M = 200;
/** 작은 천은 중심선에서 이만큼 */
const STREAM_SHORE_M = 120;

export const toM = (p) => [(p.lon - ORIGIN.lng) * M_LNG, (p.lat - ORIGIN.lat) * M_LAT];
export const toDeg = (x, y) => ({ lat: ORIGIN.lat + y / M_LAT, lon: ORIGIN.lng + x / M_LNG });

/* ---------- 받기 ---------- */
const PATH_ONLY = 'footway|cycleway|path|pedestrian';
const WITH_ROADS = 'footway|cycleway|path|pedestrian|track|living_street|residential|unclassified|service|tertiary|secondary|primary';

export function overpassQuery([south, west, north, east], withRoads) {
  const box = `(${south},${west},${north},${east})`;
  return `
[out:json][timeout:240];
(
  way["waterway"~"^(river|stream|canal)$"]${box};
  // 큰 공원·숲·호수는 여러 조각을 묶은 relation 으로 들어 있는 경우가 많다(서울숲 등). 둘 다 받는다.
  wr["natural"="water"]${box};
  wr["leisure"~"^(park|track|pitch)$"]${box};
  wr["landuse"~"^(forest|grass|recreation_ground)$"]${box};
  wr["natural"~"^(wood|scrub)$"]${box};
  way["highway"~"^(${withRoads ? WITH_ROADS : PATH_ONLY})$"]${box};
);
out geom;`.replace(/^\s*\/\/.*$/gm, '');
}

// Overpass 서버는 누가 요청하는지 밝히지 않으면(User-Agent) 406으로 거절한다. 한 곳이 막히면 다음 서버로.
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const HEADERS = {
  'Content-Type': 'application/x-www-form-urlencoded',
  Accept: 'application/json',
  'User-Agent': 'TribeGame-map-bake/0.2 (https://github.com/woghks6924/TribeGame)',
};
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 서버가 JSON 대신 보낸 오류 문서에서 이유 한 줄을 뽑는다. */
const reason = (text) => (text.match(/<remark>([\s\S]*?)<\/remark>/)?.[1] ?? text.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 200);

/** Overpass에 질의한다. 바쁘면 쉬었다 다시, 그래도 안 되면 다음 서버. 다 실패하면 예외. */
export async function overpass(query, log = console.log) {
  for (const url of SERVERS) {
    const host = new URL(url).host;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(url, { method: 'POST', headers: HEADERS, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(300_000) });
        const text = await res.text();
        if (res.ok && text.trimStart().startsWith('{')) return { json: JSON.parse(text), host };
        log(`  ${host}: ${res.status} ${reason(text) || res.statusText}`);
        if (attempt < 3 && [429, 502, 503, 504].includes(res.status)) {
          log(`  ${attempt * 20}초 뒤 다시 해봅니다.`);
          await sleep(attempt * 20_000);
          continue;
        }
      } catch (e) {
        log(`  ${host}: ${e.message}`);
      }
      break;
    }
  }
  throw new Error('모든 Overpass 서버에서 받지 못했습니다');
}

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

/** Overpass 결과를 종류별 면·선으로 나눈다(m 좌표, 단순화). */
export function extract(raw) {
  const areas = [];
  const rivers = [];
  const streams = [];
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
  const boxed = (lines) => lines.map((l) => ({ line: l, box: bboxOf(l) }));
  for (const a of areas) a.box = bboxOf(a.ring);
  return { areas, rivers: boxed(rivers), streams: boxed(streams), paths: boxed(paths) };
}

/**
 * m 좌표 사각형 [x0, y0, x1, y1] 안에 완전히 들어가는 500m 칸을 굽는다.
 * 사각형 밖 데이터도 물가 판정과 면 자르기에 쓰이므로, 받을 때는 사각형보다 넉넉히(300m 이상) 받는다.
 */
export function bakeTiles(feat, [bx0, by0, bx1, by1]) {
  const { areas, rivers, streams, paths } = feat;
  const waters = areas.filter((a) => a.kind === 'water');
  const zoneAt = (p) => {
    const hit = (kind) => areas.some((a) => a.kind === kind && near(a.box, p, 0) && inside(p, a.ring));
    if (hit('water')) return 'w';
    if (hit('track')) return 't';
    if (hit('forest')) return 'g';
    if (hit('park') || hit('pitch')) return 'p';
    const shore =
      waters.some((a) => near(a.box, p, SHORE_M) && lineDist(p, a.ring) <= SHORE_M) ||
      rivers.some((l) => near(l.box, p, SHORE_M) && lineDist(p, l.line) <= SHORE_M) ||
      streams.some((l) => near(l.box, p, STREAM_SHORE_M) && lineDist(p, l.line) <= STREAM_SHORE_M);
    return shore ? 'b' : 'o';
  };
  const round = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const tiles = {};
  const count = { o: 0, b: 0, p: 0, g: 0, t: 0, w: 0 };
  for (let tx = Math.ceil(bx0 / TILE_M); (tx + 1) * TILE_M <= bx1 + 0.001; tx++) {
    for (let ty = Math.ceil(by0 / TILE_M); (ty + 1) * TILE_M <= by1 + 0.001; ty++) {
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
      const overlaps = (b) => b[0] <= x1 && b[2] >= x0 && b[1] <= y1 && b[3] >= y0;
      const shapes = [];
      for (const a of areas) {
        if (!overlaps(a.box)) continue;
        const c = clipRing(a.ring, x0, y0, x1, y1);
        if (c) shapes.push({ k: a.kind, r: round(simplify(c.concat([c[0]]), 1)).slice(0, -1) });
      }
      const cut = (lines) =>
        lines
          .filter((l) => overlaps(l.box))
          .flatMap((l) => clipLine(l.line, x0, y0, x1, y1))
          .map(round)
          .filter((l) => l.length > 1);
      tiles[`${tx}_${ty}`] = { zones, paths: cut(paths), streams: cut(streams), shapes };
    }
  }
  return { tiles, count };
}

export function zoneSummary(count) {
  const total = Object.values(count).reduce((a, b) => a + b, 0) || 1;
  const pct = (k) => `${Math.round((count[k] / total) * 100)}%`;
  return `도심 ${pct('o')} · 물가 ${pct('b')} · 공원 ${pct('p')} · 산·숲 ${pct('g')} · 트랙 ${pct('t')} · 물 위 ${pct('w')}`;
}

/** 이어 붙인 바깥 경계 고리들 (행정 경계용) */
export function ringsOfRelation(rel) {
  const outer = rel.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => m.geometry.map(toM));
  return stitch(outer);
}
export { inside };

export const META = { origin: ORIGIN, tileM: TILE_M, cellM: CELL_M, source: '© OpenStreetMap contributors (ODbL)' };
