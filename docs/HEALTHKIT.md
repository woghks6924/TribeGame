# 건강 앱 연동 계획

아직 구현하지 않았다. 지금 앱은 `src/services/workoutSource.ts` 의 가짜 출처로 돈다.

## 할 일

`WorkoutSource` 와 `StepsSource` 를 건강 앱 데이터로 구현하고, 파일 맨 아래의 `workoutSource`·`stepsSource` 를 바꿔 끼운다.
화면과 게임 규칙은 건드리지 않는다.

## 확인된 것 (2026년 12월 기준)

- 후보 라이브러리: `@kingstinct/react-native-healthkit`. Expo 설정 플러그인이 있고 `react-native-nitro-modules` 를 같이 설치한다.
- Expo Go에서는 동작하지 않는다. 개발 빌드(`npx expo run:ios` 또는 EAS)가 필요하다.
- 실기기에서 테스트해야 한다.

## 확인이 필요한 것

- 라이브러리의 현재 API 이름. 설치한 버전의 문서를 읽고 쓴다. 기억에 의존하지 않는다.
- 운동 경로를 읽는 권한 항목과 조회 방법.
- 실내 여부를 알려주는 메타데이터가 운동 기록에 어떻게 들어 있는지.
- 가민 기록이 건강 앱에 경로까지 넘어오는지. 안 넘어오면 GPX 가져오기로 받는다.
- 손으로 입력한 기록을 걸러낼지.

## 건강 앱 기록 → Workout 변환

| Workout 필드 | 넣을 값 |
|---|---|
| `id` | 건강 앱 기록의 고유 ID (같은 기록이 두 번 반영되지 않게 하는 열쇠) |
| `kind` | 러닝이면 `run`, 그 밖은 `other` |
| `indoor` | 실내 운동 여부 |
| `distanceKm`, `durationMin` | 거리, 시간 |
| `route` | 야외 러닝의 경로 좌표. 없으면 비운다(실내로 처리된다) |

경로 좌표는 수천 개일 수 있다. 게임에 넣기 전에 20~30m 간격으로 솎아낸다.

인증 카드용 선택 값(`Workout` 의 `kcal`, `avgHr`, `cadence`, `climbM`, `startMin`)도 여기서 채운다: 활동 에너지, 평균 심박, 걸음 수÷시간, 오른 높이(`HKMetadataKeyElevationAscended`), 시작 시각. 없으면 비워 두면 카드 목록에서 빠진다. 게임 규칙은 이 값들을 보지 않는다.

## 스트라바

스트라바 API는 쓰지 않는다. API로 받은 활동 데이터를 다른 사용자에게 보여주는 것이 약관상 막혀 있어서 크루 기능과 맞지 않는다.
