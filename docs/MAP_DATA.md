# 지형 데이터 (오픈스트리트맵)

지금 세계는 `src/game/world.ts` 에 손으로 찍은 좌표다. 한강과 코스 몇 개뿐이라 중랑천, 양재천, 탄천 같은 천과 운동장 트랙, 도심 달리기를 담지 못한다.
오픈스트리트맵(OSM) 데이터를 한 번 가공해 게임용 타일로 만들어 두고, 앱은 그 타일만 읽게 바꾼다.

## 지금 상태 (2026-12-04)

- 굽기와 앱 연결이 동작한다. 데이터가 있는 곳은 실제 길을 따라 실이 놓이고, 3D 세계도 실제 물·공원·숲·트랙·길로 그린다. 없는 곳은 `world.ts` 의 근사 지형을 쓴다.
- 앱에 묶인 것: 성수 구역(서울숲, 중랑천 하류, 응봉산, 한강 일부) 30타일, 산책로·자전거길만 (`assets/map/seongsu.json`).
- 서울 전체(도로 포함)는 아래 스크립트로 굽고 Supabase 에 올려 앱이 받아 쓰게 만들어 두었다. **스크립트는 오프라인 시험만 했고 실제 서울 전체로는 아직 돌리지 않았다.**
- 트랙은 아직 전용 실이 없어 공원 실(분홍)로 친다. 건물은 아직 무작위 상자다.
- 앱 안 출처 표기(`© OpenStreetMap contributors`)를 아직 넣지 않았다. 출시 전에 넣는다.

## 서울 전체 (도로 포함) → Supabase

한 번 돌려두고 분기에 한 번쯤 다시 돌린다. 윈도우·맥 모두 Node만 있으면 된다.

### 1. 준비 (한 번)

1. Supabase 대시보드 → Storage → New bucket: 이름 `map-tiles`, **Public bucket 켜기**.
2. `.env.example` 을 `.env.local` 로 복사하고 세 값을 채운다. `SUPABASE_SERVICE_ROLE_KEY` 는 Settings → API 의 service_role 키다. 모든 권한을 가진 키라서 앱이나 저장소에는 절대 넣지 않는다(`.env.local` 은 git에 안 올라간다).

### 2. 시험 한 칸

```bash
node scripts/osm/seoul.mjs --test
```

서울 경계를 받고, 서울숲 일대 4km 칸 하나(타일 64개)를 받아 굽는다. `data/tiles/` 에 파일이 생기면 성공.

### 3. 서울 전체

```bash
node scripts/osm/seoul.mjs
```

- 서울을 4km 칸으로 나눠 서울에 걸친 칸(약 60~70개)만 차례로 받고 굽는다. 칸마다 받기 10~60초, 쉬기 10초. 전체 1~2시간.
- 진행과 남은 시간이 찍힌다. 중간에 끊기거나 칸 몇 개가 실패해도 다시 실행하면 끝난 칸은 건너뛰고 이어서 한다.
- 결과: `data/tiles/<x>_<y>.json` 수천 개 + `data/tiles/index.json`(목록). 산책로만 받으려면 `--paths-only`.
- 처음부터 다시 하려면 `data/osm/seoul` 과 `data/tiles` 를 지운다.

### 4. 올리기

```bash
node --env-file=.env.local scripts/osm/upload.mjs
```

8개씩 동시에 올린다. 바뀌지 않은 타일은 건너뛰므로 다시 굽고 나서 돌려도 바뀐 것만 올라간다. 목록(`index.json`)은 타일이 다 올라간 뒤 마지막에 올린다.

### 5. 앱

`.env.local` 의 `EXPO_PUBLIC_TILE_BASE_URL` 이 채워져 있으면 앱이 내 주변 1km 타일을 받아 기기에 저장해 두고 쓴다(`src/services/tileSource.ts`). 처음 가는 동네만 잠깐 받고, 그다음부터는 저장된 걸 쓴다. 주소가 비어 있으면 앱에 묶인 성수 타일만 쓴다.
`.env.local` 을 바꾸면 `npx expo start -c` 로 캐시를 비우고 다시 띄운다.

### 다시 굽기

지도는 계속 바뀌니 분기에 한 번 3~4단계를 다시 돌린다. 굽는 방식(칸 크기, 지형 판정)을 바꿨으면 `--prefix=seoul/v2` 처럼 새 폴더에 올리고 앱 주소도 바꾼다.

## 좁은 구역 하나만 (앱에 묶는 용도, 시험용)

### 1단계: 받기

```bash
node scripts/osm/fetch.mjs banpo 37.495 126.975 37.530 127.030
node scripts/osm/fetch.mjs jungnang 37.560 127.040 37.620 127.090
```

Overpass API에서 해당 구역의 물길, 공원, 트랙, 길을 받아 `data/osm/raw-<이름>.json` 으로 저장한다.
기본은 산책로·자전거길만 받는다. 일반 도로까지 필요하면 끝에 `--roads` 를 붙인다(훨씬 무겁다).

Overpass 공용 서버는 자주 바쁘다(502, 504). 스크립트가 한 번 더 시도하고 다른 서버로 넘어간다. 다 실패하면 구역을 줄이거나 몇 분 뒤 다시 한다.
브라우저로 보고 싶으면 overpass-turbo.eu 에서 같은 조건으로 실행하고 '내보내기'로 받아도 된다.
받은 뒤 자주 뛰는 곳(천, 학교 트랙)이 들어 있는지 눈으로 확인한다. 빠진 곳이 있으면 태그를 추가한다.

가져오는 태그:

| 게임에서의 종류 | OSM 태그 |
|---|---|
| 물가 (파란 실) | `waterway=river/stream/canal`, `natural=water` |
| 공원 (분홍 실) | `leisure=park`, `landuse=grass/recreation_ground` |
| 산·숲 (초록 실) | `landuse=forest`, `natural=wood/scrub` |
| 트랙 (트랙 전용 실) | `leisure=track` |
| 길 (실이 놓이는 자리, 그 밖은 도심·주황 실) | `highway=footway/cycleway/path/pedestrian/...` |

### 2단계: 굽기 (`scripts/osm/bake.mjs`)

원본을 500m 칸으로 자른다. 범위 안에 완전히 들어가는 칸만 굽는다. 지역 하나가 파일 하나(`assets/map/<이름>.json`)이고, 그 안에 `"<x>_<y>"` 를 열쇠로 타일이 들어 있다.
좌표는 위경도 대신 서울 중심(37.535, 127.02)에서 동쪽·북쪽으로 몇 m인 정수다.

```jsonc
{
  "x": 1234, "y": 5678,          // 칸 번호 (서울 중심 기준 500m 단위)
  "zones": "ooobbbppp...",       // 50m 격자 10×10 = 100글자. o 도심, b 물가, p 공원, g 산·숲, t 트랙, w 물 위
  "paths": [[[x, y], ...]],      // 단순화한 길(타일 경계에서 자름). 실은 이 위에 놓인다
  "streams": [[[x, y], ...]],    // 작은 천 중심선
  "shapes": [{ "k": "water", "r": [[x, y], ...] }]  // 3D로 그릴 물·공원·숲·트랙·운동장 (타일 경계에서 자름)
}
```

- 물가(`b`)는 물 면 가장자리나 강 중심선에서 200m, 작은 천은 120m 안. 물 위(`w`)에는 아무것도 놓지 않는다.
- 길은 5m 오차로 단순화해 용량을 줄인다.
- 건물은 처음엔 넣지 않는다. 용량이 크게 늘어난다. 길·물·녹지만으로 먼저 본다.

### 앱에서 쓰는 곳

- `src/game/mapData.ts`: 타일 보관소. 앱에 묶인 지역과 서버에서 받은 타일이 모두 여기로 들어온다(`addTile`).
- `src/services/tileSource.ts`: 서버에서 내 주변 타일을 받아 기기에 저장해 두는 문.
- `src/game/world.ts` 의 `zoneOf`·`isWater`, `spawn.ts` 의 실 배치·실밥, `three/worldGeometry.ts` 의 건물·나무, `three/World3D.tsx` 의 땅 그리기가 타일을 먼저 본다.

## 전국

같은 방식(칸 나눠 Overpass)으로 넓힐 수 있지만, 전국은 공용 서버에 부담이 크다. 그때는 Geofabrik의 한국 전체 파일(`.osm.pbf`, 수백 MB)을 받아 로컬에서 추리는 방식으로 바꾼다.

- 추리는 도구: `osmium`(윈도우는 conda나 WSL로 설치) 또는 Python의 `osmium` 패키지.
- 그 뒤는 `scripts/osm/lib/core.mjs` 의 `extract`·`bakeTiles` 를 그대로 쓴다.

## 지켜야 할 것

- 출처 표기: 앱 안에 `© OpenStreetMap contributors` 를 넣는다 (ODbL).
- `data/osm/` 의 원본은 저장소에 올리지 않는다. 구운 타일만 저장소 밖(스토리지)에 올린다.
- 사람들이 실제로 뛰는 곳 반영(크루원 경로 기반 가중치)은 서버가 생긴 뒤의 일이다.
