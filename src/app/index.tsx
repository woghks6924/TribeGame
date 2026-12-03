import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, CORRIDORS, PETS, SEOUL, YARN, activePet, completeWalk, hasPet, setActivePet, setPin, tierOf } from '../game';
import type { LatLng, RunReport, Workout } from '../game';
import { stepsSource, workoutSource } from '../services/workoutSource';
import { useStore } from '../state/store';
import { BattleModal } from '../ui/BattleModal';
import { SummaryModal } from '../ui/SummaryModal';
import { Btn, Card, H, Pill, StatusHeader, Sub, s } from '../ui/bits';
import { C } from '../ui/theme';

const ll = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });
const TIER_LABEL = { outdoor: '야외', indoor: '실내', other: '다른 운동' } as const;

export default function MapScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const world = useStore((st) => st.world)();
  const importWorkout = useStore((st) => st.importWorkout);
  const devNextDay = useStore((st) => st.devNextDay);

  const [picker, setPicker] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [report, setReport] = useState<RunReport | null>(null);
  const [battleIdx, setBattleIdx] = useState(0);
  const [steps, setSteps] = useState<number | null>(null);

  useEffect(() => {
    setSteps(null);
    workoutSource.listForDay(g.day).then(setWorkouts);
  }, [g.day]);

  const pet = activePet(g);
  const battle = report && battleIdx < report.battles.length ? report.battles[battleIdx] : null;
  const todays = g.today.routes > 0 ? g.knitRoutes.slice(-g.today.routes) : [];

  const onPick = (w: Workout) => {
    setPicker(false);
    const r = importWorkout(w);
    if (r) {
      setBattleIdx(0);
      setReport(r);
    }
  };
  const checkSteps = async () => {
    const n = await stepsSource.stepsForDay(g.day);
    setSteps(n);
    act((st) => completeWalk(st, n));
  };

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <MapView style={st.map} initialRegion={{ latitude: SEOUL.center.lat, longitude: SEOUL.center.lng, latitudeDelta: 0.13, longitudeDelta: 0.2 }} showsPointsOfInterests={false} toolbarEnabled={false}>
        {g.knitRoutes.map((r, i) => (
          <Polyline key={`k${i}`} coordinates={r.map(ll)} strokeColor={C.box} strokeWidth={3} lineDashPattern={[6, 5]} />
        ))}
        {todays.map((r, i) => (
          <Polyline key={`t${i}`} coordinates={r.map(ll)} strokeColor={C.accent} strokeWidth={5} />
        ))}
        {world.yarns
          .filter((y) => !g.today.collected.includes(y.id))
          .map((y) => (
            <Marker key={y.id} coordinate={ll(y.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={[st.yarn, { backgroundColor: YARN[y.color].hex }, (y.color === 'gold' || y.color === 'silver') && st.yarnRare]} />
            </Marker>
          ))}
        {g.today.bugDone ? null : (
          <Marker coordinate={ll(world.bug.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="좀벌레">
            <View style={st.bug} />
          </Marker>
        )}
        {g.hidden && hasPet(g, 'dragon') ? (
          <Marker coordinate={ll(g.hidden.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={g.hidden.name}>
            <View style={[st.bug, { backgroundColor: C.bad, width: 18, height: 18 }]} />
          </Marker>
        ) : null}
        {g.hidden && !hasPet(g, 'dragon') && g.hidden.hint ? <Circle center={ll(g.hidden.hint)} radius={700} fillColor="rgba(194,65,59,0.16)" strokeColor="rgba(194,65,59,0.5)" /> : null}
      </MapView>

      <ScrollView contentContainerStyle={st.panel}>
        <Btn label="오늘 운동 가져오기" onPress={() => setPicker(true)} />
        {g.hidden ? (
          <Sub>
            히든 몬스터 {g.hidden.name}: 체력 {g.hidden.hp}/{g.hidden.maxHp}, {g.hidden.daysLeft}일 남음. {hasPet(g, 'dragon') ? '빨간 표시가 위치입니다.' : '붉은 원 근처 어딘가에 있습니다.'}
          </Sub>
        ) : null}

        <Card>
          <H>데려갈 펫</H>
          <Sub>{pet ? `${PETS[pet.type].ability}.` : g.pets.length ? '펫마다 줍는 능력이 다릅니다.' : '아직 펫이 없습니다. 캐릭터 탭에서 실로 뜰 수 있습니다.'}</Sub>
          <View style={s.wrap}>
            <Chip label="없음" on={g.active === -1} onPress={() => act((x) => setActivePet(x, -1))} />
            {g.pets.map((p, i) => (
              <Chip key={p.type} label={`${PETS[p.type].name} Lv.${p.lv}`} on={g.active === i} onPress={() => act((x) => setActivePet(x, i))} />
            ))}
          </View>
        </Card>

        <Card>
          <H>오늘의 퀘스트</H>
          <View style={st.quest}>
            <View style={{ flex: 1 }}>
              <Text style={st.qTitle}>펫 산책</Text>
              <Sub>
                {CONFIG.quest.walkSteps.toLocaleString()}보를 걸으면 펫이 흰 실 1개를 물어옵니다.{steps !== null && !g.quests.walkDone ? ` 지금 ${steps.toLocaleString()}보.` : ''}
              </Sub>
            </View>
            {g.quests.walkDone ? <Pill tone="good" label="완료" /> : <Btn small ghost label="걸음 수 확인" onPress={checkSteps} />}
          </View>
          <View style={{ gap: 6 }}>
            <View style={st.quest}>
              <View style={{ flex: 1 }}>
                <Text style={st.qTitle}>오늘 뛸 곳 찜하기</Text>
                <Sub>찜한 곳을 실제로 뛰면 그곳 실을 1개 더 받습니다.</Sub>
              </View>
              {g.quests.pinDone ? <Pill tone="good" label="완료" /> : g.quests.pin ? <Pill label="찜함" /> : null}
            </View>
            {g.quests.pinDone ? null : (
              <View style={s.wrap}>
                {CORRIDORS.map((c) => (
                  <Chip key={c.id} label={c.name} on={g.quests.pin === c.id} onPress={() => act((x) => setPin(x, x.quests.pin === c.id ? null : c.id))} />
                ))}
              </View>
            )}
          </View>
          <View style={st.quest}>
            <View style={{ flex: 1 }}>
              <Text style={st.qTitle}>크루원 응원</Text>
              <Sub>크루 탭에서 크루원 한 명에게 응원을 보냅니다.</Sub>
            </View>
            {g.quests.cheered ? <Pill tone="good" label="완료" /> : null}
          </View>
        </Card>

        <Btn ghost label="개발용: 다음 날로" onPress={devNextDay} />
      </ScrollView>

      <Modal transparent animationType="slide" visible={picker} onRequestClose={() => setPicker(false)}>
        <View style={s.sheetBack}>
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>오늘 한 운동</Text>
            <Sub>지금은 샘플 기록입니다. 건강 앱을 연동하면 실제 기록이 여기에 뜹니다.</Sub>
            <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ gap: 6 }}>
              {workouts.map((w) => {
                const done = g.today.imported.includes(w.id);
                return (
                  <Pressable key={w.id} accessibilityRole="button" disabled={done} onPress={() => onPick(w)} style={[st.opt, done && { opacity: 0.45 }]}>
                    <View>
                      <Text style={st.qTitle}>{w.label}</Text>
                      <Text style={s.sub}>{done ? '반영함' : TIER_LABEL[tierOf(w)]}</Text>
                    </View>
                    <Text style={st.num}>{w.kind === 'run' ? `${w.distanceKm}km` : `${w.durationMin}분`}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Btn ghost label="닫기" onPress={() => setPicker(false)} />
          </View>
        </View>
      </Modal>

      <BattleModal battle={battle} pet={pet} workoutLabel={report?.workout.label ?? ''} onDone={() => setBattleIdx((i) => i + 1)} />
      <SummaryModal report={battle ? null : report} onClose={() => setReport(null)} />
    </SafeAreaView>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[st.chip, on && { borderColor: C.accent }]}>
      <Text style={{ fontSize: 13, color: on ? C.accent : C.ink, fontWeight: on ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  map: { height: '42%' },
  panel: { padding: 16, gap: 14, paddingBottom: 32 },
  yarn: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: '#fff' },
  yarnRare: { width: 16, height: 16, borderRadius: 8 },
  bug: { width: 14, height: 14, backgroundColor: C.ink, transform: [{ rotate: '45deg' }], borderWidth: 1.5, borderColor: '#fff' },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qTitle: { fontSize: 14, fontWeight: '600', color: C.ink },
  opt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, minHeight: 48 },
  num: { fontSize: 14, color: C.ink, fontVariant: ['tabular-nums'] },
});
