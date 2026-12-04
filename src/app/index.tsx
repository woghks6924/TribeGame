import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, CORRIDORS, HOME_DEFAULT, PETS, SAMPLE_RUNS, YARN, activePet, completeWalk, corridorById, hasPet, liveModeOf, liveNearby, setActivePet, setPin, tierOf } from '../game';
import type { BattleResult, RunReport, Workout } from '../game';
import { deviceLocation } from '../services/deviceLocation';
import { joystickLocation, simulatedLocation } from '../services/liveLocation';
import { World3D } from '../three/World3D';
import { Joystick } from '../ui/Joystick';
import { stepsSource, workoutSource } from '../services/workoutSource';
import { useStore } from '../state/store';
import { BattleModal } from '../ui/BattleModal';
import { GameMap } from '../ui/GameMap';
import { SummaryModal } from '../ui/SummaryModal';
import { Btn, Card, H, Pill, Sub, s } from '../ui/bits';
import { C } from '../ui/theme';

const TIER_LABEL = { outdoor: '야외', indoor: '실내', other: '다른 운동' } as const;

export default function MapScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const world = useStore((st) => st.world)();
  const importWorkout = useStore((st) => st.importWorkout);
  const devNextDay = useStore((st) => st.devNextDay);
  const live = useStore((st) => st.live);
  // 지형 타일이 새로 받아지면 다시 그린다.
  useStore((st) => st.mapVersion);
  const loadTilesAround = useStore((st) => st.loadTilesAround);
  const liveStart = useStore((st) => st.liveStart);
  const liveStop = useStore((st) => st.liveStop);
  const liveTap = useStore((st) => st.liveTap);
  const liveFight = useStore((st) => st.liveFight);
  const [liveBattle, setLiveBattle] = useState<BattleResult | null>(null);
  const [view, setView] = useState<'3d' | 'map'>('3d');
  const [joy, setJoy] = useState(false);
  const [menu, setMenu] = useState(false);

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
  const mode = liveModeOf(live.speedKmh);
  const near = live.on && live.me ? liveNearby(g, world, live.me) : null;
  const exact = g.hidden ? hasPet(g, 'dragon') || !!g.hidden.revealed : false;
  // 가상 이동은 찜한 코스가 있으면 그 길을, 없으면 반포 한강을 따라간다.
  const home = simRouteStart(g.quests.pin);
  useEffect(() => {
    if (!live.on) loadTilesAround(home);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 시작 자리가 바뀔 때만
  }, [home.lat, home.lng, live.on]);
  const startJoy = () => {
    setJoy(true);
    setView('3d');
    liveStart(joystickLocation(live.me ?? home));
  };
  const startOther = (source: Parameters<typeof liveStart>[0]) => {
    setJoy(false);
    liveStart(source);
  };
  const simRoute = (g.quests.pin ? corridorById(g.quests.pin)?.line : undefined) ?? SAMPLE_RUNS[0].route;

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
      <View style={st.stage}>
        {view === '3d' ? (
          <World3D game={g} world={world} me={live.me ?? home} heading={live.heading} mode={live.on && live.speedKmh >= 0.5 ? mode : 'idle'} onTapYarn={liveTap} onTapBug={() => setLiveBattle(liveFight())} />
        ) : (
          <GameMap game={g} world={world} me={live.me} />
        )}
        <View style={st.toggle}>
          <Chip label="3D 탐험" on={view === '3d'} onPress={() => setView('3d')} />
          <Chip label="전체 지도" on={view === 'map'} onPress={() => setView('map')} />
          <Chip label="메뉴" on={false} onPress={() => setMenu(true)} />
        </View>
        <View style={st.hud} pointerEvents="none">
          <View style={st.hudBox}>
            <Text style={st.hudText}>
              {world.rain ? '비' : '맑음'} · 연속 {g.avatar.streak}일 · Lv.{g.avatar.level}
            </Text>
            <Text style={st.hudText}>
              실밥 {g.lint}/{CONFIG.lint.perWhite} · 흰 실 {g.yarn.white} · 타수 {g.storedHits}
            </Text>
            {live.on ? (
              <Text style={st.hudText}>
                {mode === 'run' ? '달리는 중' : mode === 'walk' ? '걷는 중' : '너무 빠름'} · {live.sessionKm.toFixed(2)}km
              </Text>
            ) : null}
          </View>
          {g.feed ? (
            <View style={st.hudBox}>
              <Text style={st.feedText} numberOfLines={3}>
                {g.feed}
              </Text>
            </View>
          ) : null}
        </View>
        {view === '3d' && live.on && joy ? <Joystick /> : null}
        {live.on ? (
          <View style={[st.endBox, view === '3d' && joy && { bottom: 68 }]}>
            <Btn small ghost label="탐험 끝내기" onPress={() => liveStop()} />
          </View>
        ) : (
          <View style={st.startBox}>
            {deviceLocation ? <Btn label="내 위치로 탐험 시작" onPress={() => startOther(deviceLocation!)} /> : null}
            <View style={st.glass}>
              <Btn ghost={!!deviceLocation} label="조이스틱으로 돌아다니기" onPress={startJoy} />
            </View>
          </View>
        )}
      </View>

      <Modal transparent animationType="slide" visible={menu} onRequestClose={() => setMenu(false)}>
        <View style={s.sheetBack}>
          <View style={[s.sheet, { paddingHorizontal: 0, paddingBottom: 0 }]}>
            <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 16 }]}>
              <Text style={s.sheetTitle}>메뉴</Text>
              <Btn small ghost label="닫기" onPress={() => setMenu(false)} />
            </View>
      <ScrollView contentContainerStyle={st.panel}>
        <Btn
          label="오늘 운동 가져오기"
          onPress={() => {
            setMenu(false);
            setPicker(true);
          }}
        />
        {g.hidden ? (
          <Sub>
            히든 몬스터 {g.hidden.name}: 체력 {g.hidden.hp}/{g.hidden.maxHp}, {g.hidden.daysLeft}일 남음. {exact ? '빨간 표시가 위치입니다.' : '붉은 원 근처 어딘가에 있습니다. 걸어서 가까이 가면 정확한 위치를 알아냅니다.'}
          </Sub>
        ) : null}

        <Card>
          <H>실시간 탐험</H>
          {live.on ? (
            <>
              <Text style={st.qTitle}>
                {mode === 'run' ? '달리는 중' : mode === 'walk' ? '걷는 중' : '너무 빠름'} · 시속 {live.speedKmh.toFixed(1)}km · {live.sessionKm.toFixed(2)}km 이동
              </Text>
              <Sub>
                {mode === 'run'
                  ? '범위 안의 실을 자동으로 줍고 진동으로 알려줍니다. 화면을 보지 않아도 됩니다.'
                  : mode === 'walk'
                    ? `파란 원 안의 실을 눌러서 줍습니다. 오늘 ${g.today.walkPicks}/${CONFIG.live.walkCap}개. 금실과 은실, 히든 몬스터는 달려야 얻습니다.`
                    : `시속 ${CONFIG.live.maxKmh}km를 넘으면 탐험이 멈춥니다.`}
              </Sub>
              {mode === 'walk' && near ? (
                <View style={s.wrap}>
                  {near.yarns
                    .filter((yn) => yn.color !== 'gold' && yn.color !== 'silver')
                    .map((yn) => (
                      <Chip key={yn.id} label={`${YARN[yn.color].name} 줍기`} on={false} onPress={() => liveTap(yn.id)} />
                    ))}
                  {near.bug ? <Chip label={`좀벌레와 싸우기 (쌓아둔 타수 ${g.storedHits})`} on={g.storedHits > 0} onPress={() => setLiveBattle(liveFight())} /> : null}
                  {near.yarns.length === 0 && !near.bug ? <Text style={s.sub}>근처에 아무것도 없습니다.</Text> : null}
                </View>
              ) : null}
              <Btn ghost label="탐험 끝내기" onPress={() => liveStop()} />
            </>
          ) : (
            <>
              <Sub>지도를 보며 움직이면서 실을 줍고 몬스터를 만납니다. 걸을 때는 눌러서, 달릴 때는 자동으로 줍습니다. 운동 기록(경험치, 연속일, 크루 점수)은 끝난 뒤 '오늘 운동 가져오기'로 반영합니다.</Sub>
              {live.note ? <Text style={s.sub}>{live.note}</Text> : null}
              {deviceLocation ? <Btn label="내 위치로 탐험 시작" onPress={() => { setMenu(false); startOther(deviceLocation!); }} /> : <Sub>웹 미리보기에서는 실제 위치를 쓸 수 없습니다. 3D 화면의 조이스틱이나 아래 가상 이동으로 해봅니다.</Sub>}
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Btn small ghost label="개발용: 가상 걷기" onPress={() => { setMenu(false); startOther(simulatedLocation(simRoute, 4)); }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Btn small ghost label="개발용: 가상 달리기" onPress={() => { setMenu(false); startOther(simulatedLocation(simRoute, 9)); }} />
                </View>
              </View>
            </>
          )}
        </Card>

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
          </View>
        </View>
      </Modal>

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
      <BattleModal battle={liveBattle} pet={pet} workoutLabel="쌓아둔 타수" onDone={() => setLiveBattle(null)} />
    </SafeAreaView>
  );
}

/** 조이스틱·3D 화면의 시작 위치: 찜한 코스가 있으면 그 길의 시작점, 없으면 서울숲 */
function simRouteStart(pin: string | null) {
  return (pin ? corridorById(pin)?.line[0] : undefined) ?? HOME_DEFAULT;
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
  stage: { flex: 1, backgroundColor: '#E3E7EA', overflow: 'hidden' },
  hud: { position: 'absolute', top: 10, left: 10, right: 150, gap: 6, alignItems: 'flex-start' },
  hudBox: { backgroundColor: 'rgba(246,247,248,0.9)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: C.line, gap: 2 },
  hudText: { fontSize: 12, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] },
  feedText: { fontSize: 12, color: C.mute, lineHeight: 17 },
  toggle: { position: 'absolute', top: 10, right: 10, gap: 6, alignItems: 'flex-end' },
  startBox: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 8 },
  endBox: { position: 'absolute', right: 14, bottom: 14, backgroundColor: 'rgba(246,247,248,0.9)', borderRadius: 8 },
  glass: { backgroundColor: 'rgba(246,247,248,0.9)', borderRadius: 8 },
  panel: { padding: 16, gap: 14, paddingBottom: 32 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qTitle: { fontSize: 14, fontWeight: '600', color: C.ink },
  opt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, minHeight: 48 },
  num: { fontSize: 14, color: C.ink, fontVariant: ['tabular-nums'] },
});
