# 서버 (Supabase): 계정과 크루

지형 타일을 올린 그 Supabase 프로젝트를 같이 쓴다.

## 처음 한 번 설정

1. **표와 권한 만들기**
   - 대시보드 → SQL Editor → New query
   - `supabase/migrations/001_accounts_crews.sql` 전체를 붙여넣고 Run
   - 여러 번 실행해도 안전하다.
2. **이메일 로그인 코드 켜기**
   - Authentication → Sign In / Providers → Email 이 켜져 있는지 본다.
   - Authentication → Email Templates → Magic Link 본문에 `{{ .Token }}` 이 들어가야 6자리 코드가 메일로 간다.
   - 예: `TRI.BE Race 로그인 코드: {{ .Token }}`
3. **앱에 주소 넣기**
   - Project Settings → API 에서 Project URL 과 anon public 키를 복사한다.
   - `.env.local` 에 아래 두 줄을 넣는다.
     ```
     EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
     EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
     ```
   - anon 키는 공개돼도 되는 키다. 권한은 RLS 규칙이 지킨다.
   - service_role(비밀) 키는 절대 `EXPO_PUBLIC_` 으로 넣지 않는다.
4. `npx expo start -c` 로 다시 띄운다(캐시를 비워야 새 값이 들어간다).

둘 중 하나라도 비어 있으면 앱은 지금처럼 가상 크루원과 하는 연습 모드로 돈다.

## 무엇이 되나

| 누가 | 할 수 있는 것 |
|---|---|
| 누구나 | 이메일 코드로 가입·로그인, 닉네임 정하기 |
| 크루 없는 사람 | 크루 만들기(만든 사람이 크루장), 초대 코드로 가입 신청(여러 곳 가능) |
| 크루장 | 로고 올리기, 초대 코드 공유·새로 만들기, 신청 승인·거절, 크루원 내보내기, 크루장 넘기기 |
| 크루원 | 크루 나가기 |

규칙은 데이터베이스가 지킨다(RLS). 앱이 잘못 불러도 남의 크루를 바꿀 수 없다.
- 한 사람은 한 크루에만 들어갈 수 있다.
- 크루장은 넘기기 전에는 나갈 수 없다.
- 로고는 그 크루의 크루장만 올린다.

`supabase/migrations` 는 로컬 Postgres 16 에서 두 번 실행하고, 위 표의 시나리오(만들기·신청·자기 승인 막힘·승인·거절·넘기기·나가기·로고 권한)를 돌려 확인했다.

## 아직 안 된 것 (다음 단계)

- 애플·카카오 로그인: 애플은 개발자 계정과 개발 빌드가 필요하다. 카카오는 Supabase 의 Kakao provider 를 켠다.
- 크루원 운동 기록을 서버에 올리기와 진짜 주간 대항전 매칭: 지금은 `src/game/crew.ts` 의 가짜 크루원이다.
- 크루원 방 구경, 랭킹.

화면은 `src/ui/CrewAccount.tsx`, 서버 호출은 `src/services/crewService.ts`.
