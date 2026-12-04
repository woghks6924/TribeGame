// 힉스필드 이미지(assets/raw)를 Meshy API 로 3D 모델로 만들고, 앱용으로 다듬어 assets/models 에 넣는다.
//
// 준비 (한 번)
//   Meshy 설정 → API 에서 키를 만들고(유료 플랜 필요) .env.local 에 한 줄 추가:  MESHY_API_KEY=msy_...
//
// 사용 (프로젝트 폴더에서)
//   node --env-file=.env.local scripts/assets/meshy.mjs --plan            할 일과 예상 크레딧만 보여준다 (크레딧 안 씀)
//   node --env-file=.env.local scripts/assets/meshy.mjs --find-actions    동작 ID 를 찾아 scripts/assets/meshy-actions.json 에 쓴다 (크레딧 안 씀)
//   node --env-file=.env.local scripts/assets/meshy.mjs                   전부 만든다
//   node --env-file=.env.local scripts/assets/meshy.mjs --only=pet        종류 하나만 (character, pet, monster, prop)
//   node --env-file=.env.local scripts/assets/meshy.mjs --only=shiba      id 하나만 (같은 id 가 여러 종류에 있으면 모두)
//   --redo=shiba  그 id 를 처음부터 다시 (기록을 지우고 새로 만든다. 크레딧 다시 씀)
//   --add-clips   이미 만든 캐릭터에 새로 생긴 동작(sit·sleep 등)만 더한다. 3D·리깅은 다시 하지 않는다(동작당 3크레딧)
//
// 무엇을 만드나: assets/raw-manifest.json 의 kind 가 character, pet, monster, prop 인 것.
//   character: 이미지→3D(A 포즈, 1만 면) → 리깅(Mixamo 뼈, 1.8m) → 동작 7개 한 파일 → avatar_<id>_v1.glb
//   pet·monster: 이미지→3D(6천 면) → pet_<id>_v1.glb / monster_<id>_v1.glb   (뼈 없음. 앱이 통통 튀게 움직인다)
//   prop: 이미지→3D(3천 면) → prop_<id>_v1.glb
//
// 이어하기: 진행 기록을 assets/raw/.meshy-state.json 에 남긴다. 중간에 끊겨도 다시 실행하면
//   이미 만든 작업은 새로 만들지 않고(크레딧 안 씀) 결과만 다시 받아 이어간다.
// Meshy API v1 을 쓴다(2027-03-15 까지). 그 전에 v2 로 옮긴다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { SPEC_CLIPS, prepareModel } from './lib/prepare.mjs';

// MESHY_API_BASE 는 시험용 가짜 서버 주소를 넣을 때만 쓴다.
const API = process.env.MESHY_API_BASE ?? 'https://api.meshy.ai/openapi/v1';
// 메모장에서 붙일 때 섞이기 쉬운 따옴표·공백·보이지 않는 문자를 걷어낸다.
const KEY = process.env.MESHY_API_KEY?.replace(/[\s"'\u200b\ufeff]/g, '') || undefined;
/** 키 자체는 보여주지 않고 모양만 알려준다. */
const keyShape = () => (KEY ? `키 모양: ${KEY.slice(0, 4)}… ${KEY.length}자${KEY.startsWith('msy_') ? '' : ' (msy_ 로 시작해야 합니다)'}` : '키를 못 읽었습니다');
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const flag = (k) => process.argv.includes(`--${k}`);
const RAW = 'assets/raw';
const STATE_FILE = `${RAW}/.meshy-state.json`;
const ACTIONS_FILE = 'scripts/assets/meshy-actions.json';
const LIBRARY_FILE = 'scripts/assets/meshy-library.json';
const CONCURRENCY = 3;

/** 종류별 설정. 크레딧은 Meshy 가격표 기준 추정이다. */
const KINDS = {
  character: { polycount: 10000, pose: 'a-pose', texture: 1024, out: (id) => `avatar_${id}_v1`, credits: 30 + 5 + 3 * SPEC_CLIPS.length },
  pet: { polycount: 6000, texture: 512, out: (id) => `pet_${id}_v1`, credits: 30 },
  monster: { polycount: 6000, texture: 512, out: (id) => `monster_${id}_v1`, credits: 30 },
  prop: { polycount: 3000, texture: 512, out: (id) => `prop_${id}_v1`, credits: 30 },
};

/** 동작 ID 를 찾을 때 쓰는 검색어. 위에서부터 처음 맞는 것을 고른다. */
/** 동작 고르기: 앞쪽 패턴일수록 우선, 같으면 이름이 짧은 것. */
const ACTION_SEARCH = {
  idle: [/^idle$/, /breathing idle/, /happy idle/, /idle/],
  walk: [/^walking$/, /^walk$/, /casual walk/, /walk/],
  run: [/^running$/, /^run$/, /jog/, /run/],
  attack: [/^punch/, /jab/, /^attack$/, /punch/, /kick/, /attack/],
  hit: [/^hit reaction$/, /^hit$/, /hit reaction/, /taking .*punch/, /hit/],
  win: [/victory/, /cheer/, /celebrat/, /fist pump/],
  lose: [/defeat/, /disappoint/, /^sad/, /sad/, /upset/, /lose/, /shrug/],
  sit: [/^sitting idle$/, /^sitting$/, /^sit$/, /sitting idle/, /sit.*idle/, /sitting/],
  sleep: [/^sleeping$/, /^sleep$/, /sleeping idle/, /sleep/, /lying/, /laying/],
};
/** 귀여운 러너에 안 맞는 동작(무기, 부상, 여성/남성 전용 등)은 뺀다. */
const ACTION_EXCLUDE = /bow|arrow|rifle|gun|pistol|sword|spear|shield|axe|reload|zombie|injur|drunk|crouch|backward|strafe|woman|female|\bmale\b|sneak|swim|ladder|carry|turn\b|left|right/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

async function api(method, path, body) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429 && attempt <= 5) {
      const wait = Number(res.headers.get('retry-after') ?? 10) * 1000;
      await sleep(wait);
      continue;
    }
    const text = await res.text();
    if (!res.ok) {
      const hint = { 401: 'API 키가 없거나 틀렸습니다', 402: '크레딧이 모자랍니다', 403: '유료 플랜이 필요합니다', 422: '이 이미지·모델로는 할 수 없습니다' }[res.status] ?? '';
      throw new Error(`${method} ${path} → ${res.status} ${hint} ${text.slice(0, 300)}${res.status === 401 ? `\n  ${keyShape()}` : ''}`);
    }
    return text ? JSON.parse(text) : {};
  }
}

/** 작업이 끝날 때까지 기다린다. 실패하면 이유와 함께 예외. */
async function wait(path, label) {
  let last = -1;
  for (;;) {
    const t = await api('GET', path);
    if (t.status === 'SUCCEEDED') return t;
    if (t.status === 'FAILED' || t.status === 'CANCELED') throw new Error(`${label} ${t.status}: ${JSON.stringify(t.task_error ?? {})}`);
    if (t.progress !== last && t.progress % 25 === 0) log(`    ${label} ${t.progress}%`);
    last = t.progress;
    await sleep(Number(process.env.MESHY_POLL_MS ?? 8000));
  }
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`내려받기 실패 ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

/**
 * 이미지를 data URI 로 만든다. watermark 면 힉스필드 글자(오른쪽 아래)를 바로 옆 배경색으로 덮는다.
 * 3D 로 바꿀 때 Meshy 가 배경을 지우므로 덮은 자국은 남지 않는다.
 */
async function imageDataUri(file, watermark) {
  if (!watermark) return `data:image/png;base64,${(await sharp(file).png().toBuffer()).toString('base64')}`;
  const img = sharp(file);
  const { width, height } = await img.metadata();
  const box = { w: Math.round(width * 0.36), h: Math.round(height * 0.08) };
  // 글자 바로 위의 같은 크기 배경을 잘라 그대로 덮는다. 단색으로 덮는 것보다 그라데이션이 자연스럽다.
  const patch = await sharp(file).extract({ left: width - box.w, top: height - box.h * 2, width: box.w, height: box.h }).png().toBuffer();
  const buf = await img.composite([{ input: patch, left: width - box.w, top: height - box.h }]).png().toBuffer();
  return `data:image/png;base64,${buf.toString('base64')}`;
}

/* ---------- 기록 ---------- */
const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
const save = () => writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
const keyOf = (item) => `${item.kind}:${item.id}`;

/* ---------- 동작 ID ---------- */
async function findActions() {
  const lib = await api('GET', '/animations/library');
  const list = Array.isArray(lib) ? lib : (lib.result ?? lib.items ?? lib.data ?? []);
  const biped = list.filter((a) => (!a.rig_type || /biped|human/i.test(a.rig_type)) && a.name && !ACTION_EXCLUDE.test(a.name));
  writeFileSync(LIBRARY_FILE, JSON.stringify(list.map((a) => ({ action_id: a.action_id, name: a.name, category: a.category, rig_type: a.rig_type })), null, 0).replace(/},{/g, '},\n{'));
  // 이미 고른 동작(손으로 고친 것 포함)은 그대로 두고, 없는 것만 새로 고른다.
  const old = existsSync(ACTIONS_FILE) ? JSON.parse(readFileSync(ACTIONS_FILE, 'utf8')) : {};
  const picked = {};
  for (const clip of SPEC_CLIPS) {
    if (old[clip]?.action_id != null) {
      picked[clip] = old[clip];
      log(`${clip.padEnd(6)} ${old[clip].action_id} ${old[clip].name ?? ''} (그대로)`);
      continue;
    }
    const scored = [];
    for (const a of biped) {
      const rank = ACTION_SEARCH[clip].findIndex((re) => re.test(a.name.toLowerCase()));
      if (rank >= 0) scored.push({ a, rank });
    }
    scored.sort((x, y) => x.rank - y.rank || x.a.name.length - y.a.name.length);
    const top = scored.slice(0, 5).map(({ a }) => a);
    if (top[0]) picked[clip] = { action_id: top[0].action_id, name: top[0].name, category: top[0].category, preview_url: top[0].preview_url };
    log(`${clip.padEnd(6)} ${top.length ? top.map((a) => `${a.action_id} ${a.name}`).join(' | ') : '못 찾음'}`);
  }
  writeFileSync(ACTIONS_FILE, JSON.stringify({ about: 'Meshy 동작 ID. --find-actions 가 고른 것(줄마다 첫 후보). 마음에 안 들면 action_id 만 바꾼다. 미리보기는 preview_url.', ...picked }, null, 1));
  log(`\n줄마다 첫 번째를 골라 ${ACTIONS_FILE} 에 썼습니다. 전체 ${list.length}개 목록은 ${LIBRARY_FILE}.`);
}

/* ---------- 만들기 ---------- */
async function build(item) {
  const cfg = KINDS[item.kind];
  const k = keyOf(item);
  const s = (state[k] ??= {});
  const out = `assets/models/${cfg.out(item.id)}.glb`;
  const tag = `[${item.kind} ${item.id}]`;
  if (s.done && existsSync(out) && !needsClips(item)) return log(`${tag} 이미 끝남 → ${out}`);
  if (s.done && needsClips(item)) {
    log(`${tag} 동작을 더합니다: ${wantedClips().filter((c) => !s.animClips?.includes(c)).join(', ')}`);
    delete s.anim;
    delete s.done;
    save();
  }

  // 1. 이미지 → 3D
  if (!s.i23) {
    log(`${tag} 이미지→3D 요청`);
    const body = {
      image_url: await imageDataUri(`${RAW}/${item.file}`, item.watermark),
      ai_model: 'latest',
      should_texture: true,
      enable_pbr: false,
      should_remesh: true,
      topology: 'triangle',
      target_polycount: cfg.polycount,
      target_formats: ['glb'],
      ...(cfg.pose ? { pose_mode: cfg.pose } : {}),
    };
    s.i23 = (await api('POST', '/image-to-3d', body)).result;
    save();
  }
  const i23 = await wait(`/image-to-3d/${s.i23}`, `${tag} 3D`);
  let glbUrl = i23.model_urls?.glb;

  // 2. 캐릭터: 리깅 → 동작
  let clipNames;
  if (item.kind === 'character') {
    if (!s.rig) {
      log(`${tag} 리깅 요청`);
      s.rig = (await api('POST', '/rigging', { input_task_id: s.i23, height_meters: 1.8, skeleton_template: 'mixamo' })).result;
      save();
    }
    const rig = await wait(`/rigging/${s.rig}`, `${tag} 리깅`);
    glbUrl = rig.result?.rigged_character_glb_url;

    const actions = readActions();
    const wanted = wantedClips();
    if (wanted.length) {
      if (!s.anim) {
        log(`${tag} 동작 ${wanted.length}개 요청 (${wanted.join(', ')})`);
        s.anim = (await api('POST', '/animations', { rig_task_id: s.rig, action_ids: wanted.map((c) => actions[c].action_id) })).result;
        s.animClips = wanted;
        save();
      }
      const anim = await wait(`/animations/${s.anim}`, `${tag} 동작`);
      glbUrl = anim.result?.animation_glb_url;
      clipNames = s.animClips;
    } else {
      // 동작 ID 가 없으면 리깅 때 딸려 오는 걷기·달리기만이라도 쓴다.
      log(`${tag} 동작 ID 가 없어 걷기만 받습니다. 먼저 --find-actions 를 실행하세요.`);
      glbUrl = rig.result?.basic_animations?.walking_glb_url ?? glbUrl;
      clipNames = ['walk'];
    }
  }
  if (!glbUrl) throw new Error(`${tag} 받을 GLB 주소가 없습니다`);

  // 3. 내려받아 다듬기
  const tmp = join(tmpdir(), `meshy-${item.kind}-${item.id}.glb`);
  await download(glbUrl, tmp);
  const r = await prepareModel(tmp, out, { clipNames, textureSize: cfg.texture, log: () => {} });
  s.done = new Date().toISOString();
  s.credits = (i23.consumed_credits ?? 0) + (s.creditsExtra ?? 0);
  save();
  log(`${tag} 완료 → ${out} ${(r.bytes / 1024).toFixed(0)}KB, 삼각형 ${r.tris}${r.joints ? `, 뼈 ${r.joints}, 동작 ${r.clips.join('/')}` : ''}`);
}

const readActions = () => (existsSync(ACTIONS_FILE) ? JSON.parse(readFileSync(ACTIONS_FILE, 'utf8')) : {});
/** 동작 ID 가 정해진 규격 동작들 */
const wantedClips = () => {
  const a = readActions();
  return SPEC_CLIPS.filter((c) => a[c]?.action_id != null);
};
/** --add-clips 일 때: 이미 만든 캐릭터에 빠진 동작이 있는가 */
function needsClips(item) {
  if (!flag('add-clips') || item.kind !== 'character') return false;
  const s = state[keyOf(item)];
  return !!s?.rig && wantedClips().some((c) => !s.animClips?.includes(c));
}

/* ---------- 실행 ---------- */
const manifest = JSON.parse(readFileSync('assets/raw-manifest.json', 'utf8'));
const only = arg('only');
const redo = arg('redo');
let items = manifest.items.filter((i) => KINDS[i.kind]);
if (only) items = items.filter((i) => i.kind === only || i.id === only);
if (redo) for (const i of items.filter((i) => i.id === redo)) delete state[keyOf(i)];

const missing = items.filter((i) => !existsSync(`${RAW}/${i.file}`));
const todo = items.filter((i) => needsClips(i) || !(state[keyOf(i)]?.done && existsSync(`assets/models/${KINDS[i.kind].out(i.id)}.glb`)));
const fresh = todo.filter((i) => !state[keyOf(i)]?.i23);
const estimate = fresh.reduce((s, i) => s + KINDS[i.kind].credits, 0) + todo.filter(needsClips).length * 3 * wantedClips().length;

if (flag('plan') || !KEY) {
  log(`만들 것 ${todo.length}개 (이미 끝난 것 ${items.length - todo.length}개). 새로 쓸 크레딧 약 ${estimate}.`);
  for (const i of todo) log(`  ${i.kind.padEnd(9)} ${i.id.padEnd(10)} → assets/models/${KINDS[i.kind].out(i.id)}.glb${needsClips(i) ? '  (동작 추가)' : state[keyOf(i)]?.i23 ? '  (이어하기)' : ''}`);
  if (missing.length) log(`원본 이미지가 없는 것: ${missing.map((i) => i.file).join(', ')}`);
  if (!existsSync(ACTIONS_FILE) && todo.some((i) => i.kind === 'character')) log('캐릭터 동작 ID 가 아직 없습니다. 먼저 --find-actions 를 실행하세요.');
  if (!KEY) log('\nMESHY_API_KEY 가 없습니다. .env.local 에 넣고 --env-file=.env.local 로 실행하세요.');
  process.exit(0);
}
if (flag('find-actions')) {
  await findActions();
  process.exit(0);
}
if (missing.length) {
  log(`원본 이미지가 없어 건너뜁니다: ${missing.map((i) => i.file).join(', ')}`);
}
const queue = todo.filter((i) => !missing.includes(i));
log(`${queue.length}개를 만듭니다. 새로 쓸 크레딧 약 ${estimate}. 동시에 ${CONCURRENCY}개씩.`);
mkdirSync('assets/models', { recursive: true });
let failed = 0;
let next = 0;
async function worker() {
  while (next < queue.length) {
    const item = queue[next++];
    try {
      await build(item);
    } catch (e) {
      failed++;
      log(`[${item.kind} ${item.id}] 실패: ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
log(`\n끝. ${queue.length - failed}개 완료${failed ? `, ${failed}개 실패 (다시 실행하면 이어서 합니다)` : ''}.`);
log('다음: git add assets/models && git commit 으로 올리거나, Claude 에게 "모델 다 만들었어" 라고 알려주세요.');
