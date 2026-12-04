# TRI.BE Race

러닝크루용 iOS 앱. 달린 기록을 가져와 지도 위의 실을 줍고, 그 실로 펫을 뜨고, 크루끼리 주간 대항전을 한다.
지금은 **그레이박스에서 에셋으로 넘어가는 단계**다. 화풍은 아트토이. 아바타 7종(고를 수 있음)·펫 6종·몬스터 2종·건물·가게·실 뭉치가 생성 에셋(GLB)으로 들어갔다. 나무는 아직 원뿔이다. 화면은 게임식 UI(크림색+코발트, 두툼한 버튼, 아이콘 수량, 5탭)로 바꿨다.

Expo·React Native API를 쓰기 전에는 `AGENTS.md`의 지침대로 설치된 SDK 버전의 문서를 먼저 확인한다.

## 정해진 것

- iOS 먼저. 안드로이드 크루원은 나중에 웹 보기와 수동 업로드로 대응한다.
- 메인 화면은 포켓몬고식 3D 탐험이다. 지도 SDK 위에 얹지 않고 세계를 직접 그린다(`src/three/World3D.tsx`). 오픈스트리트맵에서 구운 지역은 실제 물·공원·길로 그리고, 그 밖은 손으로 찍은 근사 코스로 그린다. 건물은 아직 무작위 상자다. 전체 지도(2D)는 오늘의 실 배치를 한눈에 보는 보조 화면이다.
- 달린 뒤에 기록을 가져와 반영하는 사후 획득도 그대로 있다. 힘(경험치, 타수)의 원천은 운동 기록이다.
- 실시간 탐험도 있다. 걷는 속도에서는 눌러서 줍고, 달리는 속도에서는 자동으로 줍고 진동으로만 알린다(달리면서 화면을 누르게 하지 않는다). 시속 20km를 넘으면 멈춘다.
- 주인공은 아바타와 펫 둘 다. 아바타는 얼마나 뛰었나(거리·꾸준함)로, 펫은 어디서 뛰었나(장소별 실)로 큰다.
- 전투는 자동이다. 거리 = 타수, 연속일 = 방어. 져도 잃는 것은 없다. 직접 조작 전투는 만들지 않는다.
- 운동은 3단으로 인정한다: 야외 러닝(전부) / 트레드밀(거리 인정, 흰 실) / 다른 운동(시간 인정, 흰 실).
- 크루 대항전은 주마다 주제가 바뀐다. 인원수로 유불리가 갈리지 않게 인당 평균을 쓴다.
- 약탈처럼 남의 것을 빼앗는 기능은 넣지 않는다.
- 워치 앱은 만들지 않는다.

규칙의 자세한 내용과 이유는 `docs/GAME_RULES.md`.
얘기는 됐지만 아직 넣지 않은 방향은 `docs/BACKLOG.md`, 지형 데이터 계획은 `docs/MAP_DATA.md`.

## 구조

```
scripts/osm/      오픈스트리트맵 받기·굽기. seoul.mjs(서울 전체) → upload.mjs(Supabase). 공용 로직은 lib/core.mjs
assets/map/       앱에 묶인 지형 타일 (성수)
src/game/         게임 규칙. 순수 TypeScript. React·Expo를 import하지 않는다.
  config.ts       밸런스 수치 전부. 숫자는 여기서만 고친다.
  world.ts        서울 지형·코스(근사 좌표)와 샘플 러닝. 구운 지형이 있으면 그걸 먼저 본다
  mapData.ts      지형 타일 보관소. 앱에 묶인 것 + 서버에서 받은 것
  spawn.ts        날짜별 실 배치 (날짜가 같으면 모두 같은 지도)
  rules.ts        운동 인정, 줍기, 전투, 성장
  crew.ts         대항전 점수, 가짜 크루원 시뮬레이션
  minigame.ts     미니게임: 무한 달리기(열림), 실뭉치 달리기(보류)
  shelters.ts     쉼터: 지도 위 고정 장소, 하루 한 번 보상
  engine.ts       상태를 바꾸는 유일한 곳. 전부 (상태) => 새 상태
src/services/     바깥 세계와 닿는 문. 위치·지형 타일(tileSource)·계정과 크루(crewService, Supabase)는 실제 구현, 운동 기록·걸음 수는 아직 가짜.
supabase/         서버 표와 권한(RLS) SQL. 설정 방법은 docs/SERVER.md
src/state/        zustand 저장소. AsyncStorage에 저장
src/three/        3D. AvatarModel(리깅 아바타), StaticModel(펫·몬스터·소품, 건물은 인스턴싱). 실패하면 회색 상자 (@react-three/fiber/native)
                  modelFiles.ts 가 모델 목록
assets/models/    앱에 묶는 3D 모델. scripts/assets/meshy.mjs 가 Meshy API 로 만든다
assets/icons, ui, portraits/  2D. scripts/assets/icons.mjs 가 assets/raw(저장소 밖) 원본에서 만든다
scripts/assets/   에셋 자동화. 원본 목록은 assets/raw-manifest.json
src/ui/           공용 UI. bits.tsx(버튼·카드·아이콘 수량·리본), images.ts(그림 목록), Stage.tsx(배경 그림 위 3D 무대), 전투·요약 모달
                  Room.tsx(내 방·신발장), Gacha.tsx(매일 뽑기), ShareCard.tsx(인증 카드 4종), MiniGame·EndlessRun(미니게임)
src/app/          화면 (Expo Router) 5탭: 탐험(index), 캐릭터, 뜨개방(shop), 도감(dex), 크루
src/assets-spec/  에셋 교체 규격 (docs/ASSET_SPEC.md 와 짝)
web-preview/      웹 미리보기 전용 시작점과 묶기 스크립트. 아이폰 앱은 쓰지 않는다.
```

웹 미리보기는 같은 화면·규칙 코드를 쓰되 지도(`GameMap.web.tsx`)와 3D 입구(`fiber.web.ts`)만 웹용으로 바꿔 끼운다.

## 지켜야 할 것

- 게임 규칙은 `src/game/`에만 둔다. 화면에서 수치를 계산하거나 상태를 직접 고치지 않는다.
- 밸런스 숫자는 `config.ts`에만 둔다.
- 규칙을 바꾸면 `src/game/__tests__/`에 테스트를 같이 고친다.
- 외부 연동(건강 앱, 서버)은 `src/services/`의 인터페이스 뒤에 둔다. 화면과 규칙은 출처를 몰라야 한다.
- 화면 문구는 한국어, 해요체가 아닌 합니다체로 짧게.
- 화면은 웹 페이지처럼 만들지 않는다: 수량은 아이콘+숫자(`YarnCount`), 버튼은 `Btn`(두툼한 입체), 색은 `src/ui/theme.ts`. 화폐는 실 하나뿐이다(코인·보석을 넣지 않는다).
- 누를 수 있는 칸 안에 그림을 넣을 때는 `pointerEvents="none"` 인 View 로 감싼다(`Frame`, `Btn` 은 이미 그렇다).
- 끝내기 전에 `npm run typecheck` 와 `npm test` 를 돌린다.
- 비밀값(Supabase service_role 키 등)은 `.env.local` 에만 둔다. 앱에서 쓰는 값은 `EXPO_PUBLIC_` 로 시작하는 공개해도 되는 것만.

## 명령

```bash
npm install
npx expo start        # Expo Go로 실행 (지금 단계는 네이티브 빌드 없이 된다)
npm test              # 규칙 테스트
npm run typecheck
npm run web-preview   # 폰 브라우저용 미리보기 묶기 → web-preview/dist
```

## 현재 상태 (v0)

여기까지 된 것: 규칙 전체와 테스트, 화면 3개, 가짜 운동 기록·걸음 수·크루원.
타입 검사, 테스트, iOS JS 번들 생성까지 확인했다. **실기기·시뮬레이터에서는 아직 한 번도 실행하지 않았다.**
처음 실행할 때 지도 마커와 3D 캔버스 쪽에서 손볼 것이 나올 수 있다.

## 다음 할 일 (순서대로)

1. 맥에서 `npx expo start` 로 실행해 화면 3개와 전투 연출이 뜨는지 확인하고 고친다.
2. 건강 앱 연동: `docs/HEALTHKIT.md` 를 따라 `WorkoutSource`·`StepsSource` 의 실제 구현을 만든다. 개발 빌드가 필요하다.
3. GPX 파일 가져오기 (가민 등 건강 앱에 경로가 안 넘어오는 기기용).
4. 서버(Supabase): 가입·크루 관리는 됐다(`docs/SERVER.md`). 다음은 크루원 기록 올리기와 대항전 매칭. `crew.ts` 의 `simulateOthersDay` 를 실제 데이터로 바꾼다.
5. 서울 지형: `node scripts/osm/seoul.mjs` 로 서울 전체를 굽고 Supabase 에 올린 뒤 `.env.local` 에 주소를 넣는다. 앱 안 OSM 출처 표기, 트랙 전용 실. `docs/MAP_DATA.md`.
6. 인증 카드·내 방·신발장·매일 뽑기는 들어갔다(설계 `docs/DESIGN_ROOM_CARD.md`). 카드 저장·공유는 아이폰에서 확인 전이다. 남은 것: 침대·책상을 누르면 눕고 앉기(sit·sleep 동작이 모델에 들어간 뒤), 뜨개방 기본 가구 판매, 가구 추가.
7. 에셋: 3D 는 다 들어갔다(`docs/ASSET_SPEC.md`). **아이폰에서 GLB 로딩과 투명 3D 무대(Stage)는 아직 확인 전이다.** 다음은 나무 모델, 장비 아이템(신발·모자), 3D 세계의 색을 UI 톤에 맞추기.
