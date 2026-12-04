// data/tiles 의 타일을 Supabase Storage 에 올린다. 이미 올린 것 가운데 바뀌지 않은 건 건너뛴다.
//
// 준비 (한 번)
//   1. Supabase 대시보드 → Storage → New bucket: 이름 map-tiles, Public bucket 켜기
//   2. 프로젝트 폴더에 .env.local 을 만들고 (저장소에 올리지 않는다)
//        SUPABASE_URL=https://<프로젝트>.supabase.co
//        SUPABASE_SERVICE_ROLE_KEY=<Project Settings → API Keys 의 secret 키(sb_secret_...) 또는 Legacy 탭의 service_role 키>
//        EXPO_PUBLIC_TILE_BASE_URL=https://<프로젝트>.supabase.co/storage/v1/object/public/map-tiles/seoul/v1
//
// 사용: node --env-file=.env.local scripts/osm/upload.mjs [--prefix=seoul/v1] [--bucket=map-tiles]
//   service_role 키는 모든 권한을 가진 키다. 앱 코드나 저장소에 절대 넣지 않는다. 이 스크립트만 쓴다.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const BUCKET = arg('bucket', 'map-tiles');
const PREFIX = arg('prefix', 'seoul/v1');
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error('SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 가 필요합니다. 파일 맨 위의 준비를 보세요.');
  process.exit(1);
}
const DIR = 'data/tiles';
if (!existsSync(`${DIR}/index.json`)) {
  console.error(`${DIR}/index.json 이 없습니다. 먼저 node scripts/osm/seoul.mjs 를 끝까지 돌립니다.`);
  process.exit(1);
}
const MANIFEST = `${DIR}/.uploaded-${BUCKET}-${PREFIX.replace(/\//g, '_')}.json`;
const done = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const files = readdirSync(DIR).filter((f) => f.endsWith('.json') && !f.startsWith('.') && f !== 'index.json');
const hashOf = (f) => createHash('sha1').update(readFileSync(`${DIR}/${f}`)).digest('hex');

async function put(file) {
  const res = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${PREFIX}/${file}`, {
    method: 'POST',
    // 예전 service_role 키(eyJ...)는 Authorization 에도 넣고, 새 비밀 키(sb_secret_...)는 apikey 에만 넣는다.
    headers: { ...(KEY.startsWith('eyJ') ? { Authorization: `Bearer ${KEY}` } : {}), apikey: KEY, 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'max-age=86400' },
    body: readFileSync(`${DIR}/${file}`),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
}

const todo = files.filter((f) => done[f] !== hashOf(f));
console.log(`타일 ${files.length}개 가운데 올릴 것 ${todo.length}개 → ${BUCKET}/${PREFIX}`);
let ok = 0;
let fail = 0;
let i = 0;
async function worker() {
  while (i < todo.length) {
    const f = todo[i++];
    try {
      await put(f);
      done[f] = hashOf(f);
      ok++;
    } catch (e) {
      fail++;
      console.warn(`${f}: ${e.message}`);
    }
    if ((ok + fail) % 100 === 0) {
      console.log(`  ${ok + fail}/${todo.length}`);
      writeFileSync(MANIFEST, JSON.stringify(done));
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
writeFileSync(MANIFEST, JSON.stringify(done));
// 목록은 타일을 다 올린 뒤에 올린다. 앱은 목록에 있는 타일만 받으러 간다.
if (fail === 0) {
  await put('index.json');
  console.log(`끝. ${ok}개 올림, 목록 갱신. 크기 ${(files.reduce((s, f) => s + statSync(`${DIR}/${f}`).size, 0) / 1024 / 1024).toFixed(1)}MB`);
} else {
  console.log(`${ok}개 올림, ${fail}개 실패. 다시 실행하면 실패한 것만 올립니다. 목록은 다 올라간 뒤에 올립니다.`);
}
