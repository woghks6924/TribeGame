import { Image, ImageBackground, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, THEMES, cheer, hasPet, teamScore } from '../game';
import { useStore } from '../state/store';
import { Bar, Btn, Card, H, Icon, KV, Pill, Ribbon, StatusHeader, Sub, YarnIcon, s } from '../ui/bits';
import { ICON, KEYRING_ICON, UI } from '../ui/images';
import { C } from '../ui/theme';
import { CrewAccount } from '../ui/CrewAccount';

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
        <ImageBackground source={UI.club} resizeMode="cover" style={st.club} imageStyle={{ borderRadius: 19 }}>
          <Ribbon title="TRI.BE 크루" width={240} />
        </ImageBackground>
        <CrewAccount />
        <Card style={{ alignItems: 'center' }}>
          <Ribbon title={th.name} width={250} />
          <Sub>
            {th.desc} 남은 날 {daysLeft}일.
          </Sub>
          <View style={st.vs}>
            <View style={st.side}>
              <Text style={st.team}>TRI.BE</Text>
              <Text style={[st.score, { color: C.accent }]}>{a}</Text>
            </View>
            <View style={st.vsBadge}>
              <Text style={st.vsText}>VS</Text>
            </View>
            <View style={st.side}>
              <Text style={st.team} numberOfLines={1}>
                {w.oppName}
              </Text>
              <Text style={st.score}>{b}</Text>
            </View>
          </View>
          <View style={st.tug}>
            <View style={{ flex: Math.max(a, max * 0.04), backgroundColor: C.accent }} />
            <View style={{ flex: Math.max(b, max * 0.04), backgroundColor: C.ink }} />
          </View>
          <View style={s.row}>
            <Pill tone={a > b ? 'good' : a < b ? 'bad' : 'mute'} label={a > b ? '앞서는 중' : a < b ? '뒤지는 중' : '동점'} />
            {a !== b ? (
              <Text style={s.sub}>
                {diff}
                {th.unit} 차이
              </Text>
            ) : null}
          </View>
          <View style={st.prize}>
            <Text style={st.prizeLabel}>이기면</Text>
            <Image source={KEYRING_ICON[w.theme]} style={{ width: 40, height: 40 }} />
            <YarnIcon color="gold" size={34} />
            <Text style={st.prizeLabel}>
              {th.keyring} + 금실 1
            </Text>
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
              {i > 0 ? <Btn small ghost icon={ICON.clap} label="응원" disabled={g.quests.cheered} onPress={() => act((x) => cheer(x, m.name))} /> : <Icon name="flag" size={30} />}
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

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 14, gap: 14, paddingBottom: 32 },
  club: { height: 150, borderRadius: 22, borderWidth: 3, borderBottomWidth: 6, borderColor: C.shade, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8, backgroundColor: C.cream },
  vs: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 8 },
  side: { flex: 1, alignItems: 'center' },
  team: { fontSize: 14, fontWeight: '800', color: C.mute },
  score: { fontSize: 38, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  vsBadge: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.gold, borderWidth: 3, borderColor: C.goldDark, alignItems: 'center', justifyContent: 'center' },
  vsText: { fontSize: 15, fontWeight: '900', color: '#4A3305' },
  tug: { flexDirection: 'row', alignSelf: 'stretch', height: 16, borderRadius: 8, overflow: 'hidden', borderWidth: 2, borderColor: C.shade },
  prize: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.cream, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  prizeLabel: { fontSize: 12, fontWeight: '800', color: C.ink },
  member: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 6 },
  mName: { width: 44, fontSize: 14, fontWeight: '800', color: C.ink },
  mNum: { flex: 1, fontSize: 13, color: C.mute, fontVariant: ['tabular-nums'] },
});
