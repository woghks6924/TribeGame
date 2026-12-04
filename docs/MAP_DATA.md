# 지형 데이터 (오픈스트리트맵)

지금 세계는 `src/game/world.ts` 에 손으로 찍은 좌표다. 한강과 코스 몇 개뿐이라 중랑천, 양재천, 탄천 같은 천과 운동장 트랙, 도심 달리기를 담지 못한다.
오픈스트리트맵(OSM) 데이터를 한 번 가공해 게임용 타일로 만들어 두고, 앱은 그 타일만 읽게 바꾼다.

**아직 구현 전이다.** 아래는 계획이고, `scripts/osm/fetch.mjs` 는 돌려보지 못한 초안이다.

## 전체 흐름

```
OSM 원본 → 필요한 것만 추리기 → 게임용 타일로 굽기 → 정적 파일로 올리기 → 앱이 주변 타일만 받아 씀
```

## 1단계: 좁은 구역으로 시험 (윈도우·맥 모두 Node만 있으면 된다)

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

## 2단계: 타일로 굽기 (`scripts/osm/bake.mjs`, 아직 없음)

원본을 약 500m 칸으로 잘라 칸마다 JSON 하나를 만든다. 파일 이름은 `tiles/<x>_<y>.json`.

```jsonc
{
  "x": 1234, "y": 5678,          // 칸 번호 (서울 중심 기준 500m 단위)
  "zones": "ooobbbppp...",       // 50m 격자 10×10 = 100글자. o 도심, b 물가, p 공원, g 산·숲, t 트랙, w 물 위
  "paths": [[[lat, lng], ...]],  // 단순화한 길. 실은 이 위에 우선 놓인다
  "shapes": [{ "kind": "water", "ring": [[lat, lng], ...] }]  // 3D로 그릴 물·공원 모양
}
```

- 물가(`b`)는 물에서 300m 안, 물 위(`w`)에는 아무것도 놓지 않는다.
- 길은 5m 오차로 단순화해 용량을 줄인다.
- 건물은 처음엔 넣지 않는다. 용량이 크게 늘어난다. 길·물·녹지만으로 먼저 본다.

## 3단계: 앱에서 쓰기

- `src/services/tileSource.ts`: 내 주변 타일을 받아 기기에 저장해 두는 문 (다른 서비스처럼 인터페이스 + 가짜 구현부터).
- `src/game/world.ts` 의 `zoneOf`, `CORRIDORS` 를 타일 조회로 바꾼다. 규칙 코드(`rules.ts`, `engine.ts`)는 그대로 둔다.
- `src/game/spawn.ts`: 실을 코스 대신 타일의 길 위에 놓는다. 실밥(`lintAround`)은 이미 칸 기반이라 거의 그대로다.
- `src/three/World3D.tsx`: 강·공원·길을 타일의 모양으로 그린다.

## 서울 전체, 전국

Overpass는 넓은 범위에 맞지 않는다. 서울 전체부터는 Geofabrik의 한국 전체 파일(`.osm.pbf`, 수백 MB)을 받아 로컬에서 추린다.

- 추리는 도구: `osmium`(윈도우는 conda나 WSL로 설치) 또는 Python의 `osmium` 패키지.
- 그 뒤는 같은 `bake` 스크립트를 범위만 넓혀 돌린다.
- 분기에 한 번쯤 다시 돌려 갱신한다.

## 지켜야 할 것

- 출처 표기: 앱 안에 `© OpenStreetMap contributors` 를 넣는다 (ODbL).
- `data/osm/` 의 원본은 저장소에 올리지 않는다. 구운 타일만 저장소 밖(스토리지)에 올린다.
- 사람들이 실제로 뛰는 곳 반영(크루원 경로 기반 가중치)은 서버가 생긴 뒤의 일이다.
