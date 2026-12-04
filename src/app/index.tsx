import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, CORRIDORS, HOME_DEFAULT, PETS, SAMPLE_RUNS, YARN, activePet, completeWalk, corridorById, hasPet, liveModeOf, liveNearby, openDailyBox, questStars, setActivePet, setPin, tierOf, xpNeed } from '../game';
import type { BattleResult, RunReport, Workout, Yarn, YarnColor } from '../game';
import { deviceLocation } from '../services/deviceLocation';
import { joystickLocation, simulatedLocation } from '../services/liveLocation';
import { World3D } from '../three/World3D';
import { Joystick } from '../ui/Joystick';
import { stepsSource, workoutSource } from '../services/workoutSource';
import { useStore } from '../state/store';
import { BattleModal } from '../ui/BattleModal';
import { GameMap } from '../ui/GameMap';
import { MiniGame } from '../ui/MiniGame';
import { ShareCard } from '../ui/ShareCard';
import { SummaryModal } from '../ui/SummaryModal';
import { Bar, Btn, Card, H, Icon, Pill, RoundBtn, Stars, Sub, YarnCount, YarnIcon, s } from '../ui/bits';
import { CHAR_PORTRAIT, ICON } from '../ui/images';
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
  const liveShelter = useStore((st) => st.liveShelter);
  const [liveBattle, setLiveBattle] = useState<BattleResult | null>(null);
  const [view, setView] = useState<'3d' | 'map'>('3d');
  const [joy, setJoy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [quest, setQuest] = useState(false);
  const [mini, setMini] = useState(false);
  const [card, setCard] = useState<RunReport | null>(null);
  const [boxGot, setBoxGot] = useState<Partial<Yarn> | null>(null);
  const skin = useStore((st) => st.skin);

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
  const stars = questStars(g);
  const boxReady = !g.today.boxOpened && stars >= CONFIG.quest.boxNeed;
  const openBox = () => {
    const r = openDailyBox(g, Math.random);
    if (!r.got) return;
    act(() => r.state);
    setBoxGot(r.got);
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
          <World3D game={g} world={world} me={live.me ?? home} heading={live.heading} mode={live.on && live.speedKmh >= 0.5 ? mode : 'idle'} onTapYarn={liveTap} onTapBug={() => setLiveBattle(liveFight())} onTapShelter={liveShelter} />
        ) : (
          <GameMap game={g} world={world} me={live.me} />
        )}
        <View style={st.side}>
          <RoundBtn icon="map" label={view === '3d' ? '전체 지도' : '3D 탐험'} onPress={() => setView(view === '3d' ? 'map' : '3d')} />
          <RoundBtn icon="chest" label="퀘스트" badge={boxReady ? '!' : undefined} onPress={() => setQuest(true)} />
          <RoundBtn icon="bolt" label="미니게임" badge={g.energy > 0 ? `${g.energy}` : undefined} onPress={() => setMini(true)} />
          <RoundBtn icon="knit" label="운동 기록" onPress={() => setPicker(true)} />
          <RoundBtn icon="gear" label="메뉴" onPress={() => setMenu(true)} />
        </View>
        <View style={st.hud} pointerEvents="none">
          <View style={st.profile}>
            <View style={st.face}>
              <Image source={CHAR_PORTRAIT[skin]} style={{ width: '100%', height: '100%' }} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <Text style={st.level}>Lv.{g.avatar.level}</Text>
                <Text style={st.streak}>
                  {world.rain ? '비 · ' : ''}연속 {g.avatar.streak}일
                </Text>
              </View>
              <Bar value={g.avatar.xp} max={xpNeed(g.avatar.level)} color={C.gold} height={9} />
            </View>
          </View>
          <View style={s.wrap}>
            <HudChip icon={<Icon name="fist" size={20} />} text={`${g.storedHits}`} label="쌓아둔 타수" />
            <HudChip icon={<YarnIcon color="white" size={20} />} text={`${g.yarn.white}`} label="흰 실" />
            <HudChip icon={<Icon name="lint" size={20} />} text={`${g.lint}/${CONFIG.lint.perWhite}`} label="실밥" />
          </View>
          {live.on ? (
            <View style={[st.mode, { backgroundColor: mode === 'run' ? C.good : mode === 'walk' ? C.accent : C.bad }]}>
              <Text style={st.modeText}>
                {mode === 'run' ? '달리는 중' : mode === 'walk' ? '걷는 중' : '너무 빠름'} · {live.sessionKm.toFixed(2)}km
              </Text>
            </View>
          ) : null}
          {g.feed ? (
            <View style={st.toast}>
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
            {deviceLocation ? <Btn icon={ICON.map} label="내 위치로 탐험 시작" onPress={() => startOther(deviceLocation!)} /> : null}
            <Btn ghost={!!deviceLocation} icon={deviceLocation ? undefined : ICON.figure} label="조이스틱으로 돌아다니기" onPress={startJoy} />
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
                  {near.bug ? <Chip label={`${world.bug.name}와 싸우기 (쌓아둔 타수 ${g.storedHits})`} on={g.storedHits > 0} onPress={() => setLiveBattle(liveFight())} /> : null}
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
          <Sub>{pet ? `${PETS[pet.type].ability}.` : g.pets.length ? '펫마다 줍는 능력이 다릅니다.' : '아직 펫이 없습니다. 뜨개방에서 실로 뜰 수 있습니다.'}</Sub>
          <View style={s.wrap}>
            <Chip label="없음" on={g.active === -1} onPress={() => act((x) => setActivePet(x, -1))} />
            {g.pets.map((p, i) => (
              <Chip key={p.type} label={`${PETS[p.type].name} Lv.${p.lv}`} on={g.active === i} onPress={() => act((x) => setActivePet(x, i))} />
            ))}
          </View>
        </Card>

        <Btn ghost label="개발용: 다음 날로" onPress={devNextDay} />
      </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="slide" visible={quest} onRequestClose={() => setQuest(false)}>
        <View style={s.sheetBack}>
          <View style={[s.sheet, { paddingHorizontal: 0, paddingBottom: 0 }]}>
            <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 16 }]}>
              <Text style={s.sheetTitle}>오늘의 퀘스트</Text>
              <Btn small ghost label="닫기" onPress={() => { setQuest(false); setBoxGot(null); }} />
            </View>
      <ScrollView contentContainerStyle={st.panel}>
        <Card style={{ alignItems: 'center', borderColor: boxReady ? C.gold : C.line }}>
          <Image source={g.today.boxOpened ? ICON.chestOpen : ICON.chest} style={{ width: 110, height: 110, opacity: g.today.boxOpened && !boxGot ? 0.45 : 1 }} />
          <Stars n={stars} size={26} />
          {boxGot ? (
            <>
              <Text style={st.qTitle}>상자에서 나왔습니다</Text>
              <View style={s.wrap}>
                {(Object.keys(boxGot) as YarnColor[]).map((k) => (
                  <YarnCount key={k} color={k} n={boxGot[k] ?? 0} size={40} />
                ))}
              </View>
            </>
          ) : (
            <Sub>{g.today.boxOpened ? '오늘 상자는 이미 열었습니다. 내일 다시 찹니다.' : `퀘스트 ${CONFIG.quest.boxNeed}개를 하면 상자가 열립니다. 3개를 다 하면 흰 실이 하나 더 나옵니다.`}</Sub>
          )}
          {g.today.boxOpened ? null : (
            <View style={{ alignSelf: 'stretch' }}>
              <Btn tone="gold" label={boxReady ? '상자 열기' : `별 ${stars}/${CONFIG.quest.boxNeed}`} disabled={!boxReady} onPress={openBox} />
            </View>
          )}
        </Card>

        <Card>
          <H>매일 퀘스트</H>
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
      <SummaryModal
        report={battle || card ? null : report}
        onClose={() => setReport(null)}
        onCard={() => {
          setCard(report);
          setReport(null);
        }}
      />
      <ShareCard report={card} onClose={() => setCard(null)} />
      <MiniGame visible={mini} onClose={() => setMini(false)} />
      <BattleModal battle={liveBattle} pet={pet} workoutLabel="쌓아둔 타수" onDone={() => setLiveBattle(null)} />
    </SafeAreaView>
  );
}

/** 조이스틱·3D 화면의 시작 위치: 찜한 코스가 있으면 그 길의 시작점, 없으면 서울숲 */
function simRouteStart(pin: string | null) {
  return (pin ? corridorById(pin)?.line[0] : undefined) ?? HOME_DEFAULT;
}

function HudChip({ icon, text, label }: { icon: React.ReactNode; text: string; label: string }) {
  return (
    <View style={st.hudChip} accessibilityLabel={`${label} ${text}`}>
      {icon}
      <Text style={st.hudText}>{text}</Text>
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[st.chip, on && { borderColor: C.accent, backgroundColor: '#E4EAFE' }]}>
      <Text style={{ fontSize: 13, color: on ? C.accent : C.ink, fontWeight: on ? '900' : '600' }}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  stage: { flex: 1, backgroundColor: '#E3E7EA', overflow: 'hidden' },
  hud: { position: 'absolute', top: 10, left: 10, right: 92, gap: 6, alignItems: 'flex-start' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', maxWidth: 260, backgroundColor: 'rgba(255,253,247,0.94)', borderRadius: 28, padding: 5, paddingRight: 14, borderWidth: 2, borderBottomWidth: 4, borderColor: C.shade },
  face: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: C.accent, backgroundColor: C.cream },
  level: { fontSize: 16, fontWeight: '900', color: C.ink },
  streak: { fontSize: 12, fontWeight: '800', color: C.goldDark },
  hudChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(39,48,74,0.82)', borderRadius: 999, paddingLeft: 5, paddingRight: 10, paddingVertical: 3 },
  hudText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  mode: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  modeText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  toast: { backgroundColor: 'rgba(255,253,247,0.94)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 2, borderColor: C.shade },
  feedText: { fontSize: 12, fontWeight: '600', color: C.ink, lineHeight: 17 },
  side: { position: 'absolute', top: 10, right: 10, gap: 8, alignItems: 'center' },
  startBox: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 8 },
  endBox: { position: 'absolute', right: 14, bottom: 14 },
  panel: { padding: 16, gap: 14, paddingBottom: 32 },
  chip: { borderWidth: 2, borderColor: C.shade, backgroundColor: C.panel, borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  opt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.panel, borderWidth: 2, borderBottomWidth: 4, borderColor: C.line, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, minHeight: 52 },
  num: { fontSize: 15, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
});
