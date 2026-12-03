import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, THEMES, cheer, hasPet, teamScore } from '../game';
import { useStore } from '../state/store';
import { Bar, Btn, Card, H, KV, Pill, StatusHeader, Sub, s } from '../ui/bits';
import { C } from '../ui/theme';

export default function CrewScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const reset = useStore((st) => st.reset);
  const w = g.week;
  const th = THEMES[w.theme];
  const a = teamScore(w.ours, w.theme);
  const b = teamScore(w.opp, w.theme);
  const max = Math.max(a, b, 1);
  const diff = Math.round(Math.abs(a - b) * 10) / 10;
  const total = Math.round(w.ours.reduce((sum, m) => sum + m.km, 0) * 10) / 10;
  const daysLeft = 7 - (((g.day % 7) + 7) % 7);

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <ScrollView contentContainerStyle={st.body}>
        <Card>
          <View>
            <H>이번 주 주제: {th.name}</H>
            <Sub>
              {th.desc} 남은 날 {daysLeft}일.
            </Sub>
          </View>
          <Team name="TRI.BE" score={`${a}${th.unit}`} value={a} max={max} color={C.accent} />
          <Team name={w.oppName} score={`${b}${th.unit}`} value={b} max={max} color={C.ink} />
          <View style={s.row}>
            <Pill tone={a > b ? 'good' : a < b ? 'bad' : 'mute'} label={a > b ? '앞서는 중' : a < b ? '뒤지는 중' : '동점'} />
            {a !== b ? (
              <Text style={s.sub}>
                {diff}
                {th.unit} 차이
              </Text>
            ) : null}
          </View>
        </Card>

        <Card>
          <H>크루 퀘스트</H>
          <Sub>이번 주 크루 합산 {CONFIG.quest.crewKm}km를 채우면, 한 번이라도 운동한 크루원 모두 금실 1개를 받습니다.</Sub>
          <Bar value={total} max={CONFIG.quest.crewKm} />
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.sub}>{w.questDone ? '달성. 금실을 받았습니다' : total >= CONFIG.quest.crewKm ? '달성했지만 이번 주에 아직 운동하지 않았습니다' : '진행 중'}</Text>
            <Text style={s.sub}>
              {total} / {CONFIG.quest.crewKm}km
            </Text>
          </View>
        </Card>

        <Card>
          <H>우리 크루 이번 주</H>
          <Sub>{g.quests.cheered ? '오늘 응원을 보냈습니다.' : '하루에 한 명에게 응원을 보낼 수 있습니다. 받은 사람은 다음 전투에서 1타가 추가됩니다.'}</Sub>
          {w.ours.map((m, i) => (
            <View key={m.name} style={st.member}>
              <Text style={st.mName}>{m.name}</Text>
              <Text style={st.mNum}>
                {m.km}km · {m.workouts}회 · {m.areas.length}곳
              </Text>
              {i > 0 ? <Btn small ghost label="응원" disabled={g.quests.cheered} onPress={() => act((x) => cheer(x, m.name))} /> : <View style={{ width: 52 }} />}
            </View>
          ))}
        </Card>

        <Card>
          <H>시즌</H>
          <View>
            <KV k="전적" v={`${g.wins}승 ${g.losses}패`} />
            <KV k="주간 승리" v="키링 1개, 금실 1개" />
            <KV k="패배(참가)" v="그 주에 운동했다면 흰 실 2개" />
            <KV k={`시즌 ${CONFIG.crew.seasonPetWins}승`} v={hasPet(g, 'haechi') ? '한정 펫 해치 획득' : `한정 펫 해치 (${g.wins}/${CONFIG.crew.seasonPetWins})`} />
          </View>
          {g.history.slice(0, 4).map((h, i) => (
            <Sub key={`${i}-${h}`}>{h}</Sub>
          ))}
        </Card>

        <Btn ghost label="개발용: 처음부터 다시" onPress={reset} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Team({ name, score, value, max, color }: { name: string; score: string; value: number; max: number; color: string }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={st.team}>{name}</Text>
        <Text style={st.score}>{score}</Text>
      </View>
      <Bar value={value} max={max} color={color} />
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  team: { fontSize: 15, fontWeight: '600', color: C.ink },
  score: { fontSize: 20, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] },
  member: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 6 },
  mName: { width: 44, fontSize: 14, fontWeight: '600', color: C.ink },
  mNum: { flex: 1, fontSize: 13, color: C.mute, fontVariant: ['tabular-nums'] },
});
