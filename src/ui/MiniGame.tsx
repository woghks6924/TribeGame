import { useEffect, useRef, useState } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, activePet, applyGate, gateLabel, miniFinish, miniStage, miniStart, miniStartCount, miniWin } from '../game';
import type { Gate, MiniStage, YarnColor } from '../game';
import { useStore } from '../state/store';
import { Bar, Btn, Icon, Ribbon, YarnIcon, s } from './bits';
import { CHAR_PORTRAIT, ICON, MONSTER_PORTRAIT } from './images';
import { C } from './theme';
import { EndlessRun } from './EndlessRun';

/**
 * 미니게임 "실뭉치 달리기" 화면. 규칙은 src/game/minigame.ts 에 있고 여기는 움직임과 그림만 맡는다.
 * 위에서 내려다본 2D 다. 길이 아래로 흘러오고, 화면 왼쪽·오른쪽을 눌러 줄을 바꾼다.
 * 3D 를 쓰지 않아서 어떤 기기에서도 똑같이 돈다.
 */
type Phase = 'ready' | 'run' | 'boss' | 'result';
type Run = {
  stage: MiniStage;
  dist: number;
  x: number;
  lane: 0 | 1;
  count: number;
  next: number;
  /** 보스에게 던지는 진행도 0~1 */
  thrown: number;
  pop: { text: string; good: boolean; age: number } | null;
  win: boolean;
};

const ROW_FIRST = 620;
const ROW_GAP = 480;
const BOSS_GAP = 760;
const BOSS_STOP = 300;
const CROWD: YarnColor[] = ['blue', 'pink', 'green', 'orange', 'white'];
const rowAt = (i: number) => ROW_FIRST + i * ROW_GAP;

export function MiniGame({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const skin = useStore((st) => st.skin);
  const [phase, setPhase] = useState<Phase>('ready');
  const [mode, setMode] = useState<'stage' | 'endless'>('stage');
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, setFrame] = useState(0);
  const run = useRef<Run | null>(null);
  const pet = activePet(g);
  const startCount = miniStartCount(g.avatar.level, pet);

  useEffect(() => {
    if (visible) {
      setPhase('ready');
      setMode('stage');
    }
  }, [visible]);

  const begin = () => {
    if (g.energy <= 0) return;
    act(miniStart);
    run.current = { stage: miniStage(g.mini.stage), dist: 0, x: size.w * 0.27, lane: 0, count: startCount, next: 0, thrown: 0, pop: null, win: false };
    setPhase('run');
  };

  // 한 프레임씩 진행한다. 끝나면 결과를 규칙에 넘긴다.
  useEffect(() => {
    if (phase !== 'run' && phase !== 'boss') return;
    let raf = 0;
    let last = 0;
    const step = (now: number) => {
      const r = run.current;
      if (!r) return;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const tx = size.w * (r.lane === 0 ? 0.27 : 0.73);
      r.x += (tx - r.x) * Math.min(1, dt * 14);
      if (r.pop) {
        r.pop.age += dt;
        if (r.pop.age > 0.9) r.pop = null;
      }
      const bossAt = rowAt(r.stage.rows.length - 1) + BOSS_GAP;
      if (phase === 'run') {
        r.dist += (300 + Math.min(r.stage.stage, 20) * 8) * dt;
        if (r.next < r.stage.rows.length && r.dist >= rowAt(r.next)) {
          const gate = r.stage.rows[r.next][r.x < size.w / 2 ? 0 : 1];
          r.count = applyGate(r.count, gate);
          r.pop = { text: gateLabel(gate), good: gate.kind !== 'sub', age: 0 };
          r.next++;
          if (r.count <= 0) return finish(false);
        }
        if (r.dist >= bossAt - BOSS_STOP) {
          r.dist = bossAt - BOSS_STOP;
          setPhase('boss');
          return;
        }
      } else {
        r.thrown = Math.min(1, r.thrown + dt / 1.8);
        if (r.thrown >= 1) return finish(miniWin(r.stage, r.count));
      }
      setFrame((n) => n + 1);
      raf = requestAnimationFrame(step);
    };
    const finish = (win: boolean) => {
      const r = run.current;
      if (!r) return;
      r.win = win;
      act((x) => miniFinish(x, r.stage.stage, win));
      setPhase('result');
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 단계가 바뀔 때만 루프를 새로 건다
  }, [phase, size.w]);

  const r = run.current;
  const playing = (phase === 'run' || phase === 'boss') && r;
  const playerY = size.h - 190;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={st.screen}>
        <View style={st.top}>
          <View style={s.row}>
            <Icon name="bolt" size={26} />
            <Text style={st.energy}>
              {g.energy}/{CONFIG.mini.energyCap}
            </Text>
          </View>
          <Text style={st.title}>{mode === 'endless' ? '무한 달리기' : `실뭉치 달리기 · ${playing || phase === 'result' ? r?.stage.stage : g.mini.stage}단계`}</Text>
          <Btn small ghost label="나가기" onPress={onClose} />
        </View>

        <View style={st.field} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {mode === 'endless' && size.w ? <EndlessRun w={size.w} h={size.h} onExit={() => setMode('stage')} /> : null}
          {mode === 'stage' ? <Road w={size.w} h={size.h} dist={r?.dist ?? 0} /> : null}

          {playing && mode === 'stage' ? (
            <>
              {r.stage.rows.map((row, i) => {
                const y = playerY - (rowAt(i) - r.dist);
                if (i < r.next || y < -90 || y > size.h + 40) return null;
                return (
                  <View key={i} style={[st.row, { top: y - 34 }]}>
                    <GateView gate={row[0]} />
                    <GateView gate={row[1]} />
                  </View>
                );
              })}
              <Boss stage={r.stage} y={playerY - (rowAt(r.stage.rows.length - 1) + BOSS_GAP - r.dist)} w={size.w} hp={Math.max(0, r.stage.bossHp - Math.round(Math.min(r.count, r.stage.bossHp) * r.thrown))} />
              {phase === 'boss'
                ? Array.from({ length: 7 }, (_, k) => {
                    const p = (r.thrown * 5 + k / 7) % 1;
                    return (
                      <View key={k} style={{ position: 'absolute', left: r.x - 14 + (size.w / 2 - r.x) * p + Math.sin(k * 2.4) * 18 * (1 - p), top: playerY - 20 - (BOSS_STOP - 70) * p }} pointerEvents="none">
                        <YarnIcon color={CROWD[k % CROWD.length]} size={28} />
                      </View>
                    );
                  })
                : null}
              <Player x={r.x} y={playerY} count={Math.max(0, r.count - (phase === 'boss' ? Math.round(Math.min(r.count, r.stage.bossHp) * r.thrown) : 0))} skin={CHAR_PORTRAIT[skin]} bob={phase === 'run' ? Math.sin(r.dist / 26) * 4 : 0} />
              {r.pop ? (
                <Text style={[st.pop, { left: r.x - 60, top: playerY - 96 - r.pop.age * 46, opacity: 1 - r.pop.age / 0.9, color: r.pop.good ? C.accent : C.bad }]} pointerEvents="none">
                  {r.pop.text}
                </Text>
              ) : null}
              {/* 화면 전체가 조작판: 누르거나 끌고 있는 쪽 줄로 간다 */}
              <View
                accessibilityLabel="조작판"
                style={st.pad}
                onStartShouldSetResponder={() => true}
                onResponderGrant={(e) => {
                  r.lane = e.nativeEvent.locationX < size.w / 2 ? 0 : 1;
                }}
                onResponderMove={(e) => {
                  r.lane = e.nativeEvent.locationX < size.w / 2 ? 0 : 1;
                }}
              />
              {phase === 'run' && r.next === 0 ? (
                <Text style={st.hint} pointerEvents="none">
                  화면 왼쪽·오른쪽을 눌러 문을 고릅니다
                </Text>
              ) : null}
            </>
          ) : null}

          {phase === 'ready' && mode === 'stage' ? (
            <View style={st.center}>
              <View style={st.card}>
                <Ribbon title={`${g.mini.stage}단계`} />
                <Image source={g.mini.stage % CONFIG.mini.bigBossEvery === 0 ? MONSTER_PORTRAIT.hidden : MONSTER_PORTRAIT.bug} style={st.bossFace} />
                <Text style={st.big}>보스 체력 {miniStage(g.mini.stage).bossHp}</Text>
                <View style={s.row}>
                  <YarnIcon color="white" size={30} />
                  <Text style={st.sub}>실뭉치 {startCount}개로 출발합니다</Text>
                </View>
                <Text style={st.note}>문을 지나며 실뭉치를 불려 보스에게 던집니다. 레벨과 펫 레벨이 오르면 더 많이 데리고 출발합니다.</Text>
                <View style={{ alignSelf: 'stretch' }}>
                  <Btn tone="gold" icon={ICON.bolt} label={g.energy > 0 ? '시작 (번개 1개)' : '번개가 없습니다'} disabled={g.energy <= 0 || size.w === 0} onPress={begin} />
                </View>
                {g.energy <= 0 ? <Text style={st.note}>번개는 운동 기록을 반영하면 생깁니다. 러닝 1km 에 1개입니다.</Text> : null}
                <View style={{ alignSelf: 'stretch' }}>
                  <Btn ghost label={`무한 달리기 (최고 ${g.mini.best ?? 0}점)`} onPress={() => setMode('endless')} />
                </View>
              </View>
            </View>
          ) : null}

          {phase === 'result' && r && mode === 'stage' ? (
            <View style={st.center}>
              <View style={st.card}>
                <Ribbon title={r.win ? '통과' : '실패'} />
                <Image source={r.win ? ICON.chestOpen : r.stage.boss === 'hidden' ? MONSTER_PORTRAIT.hidden : MONSTER_PORTRAIT.bug} style={r.win ? { width: 110, height: 110 } : st.bossFace} />
                <Text style={st.big}>{r.win ? `실뭉치 ${r.count}개로 보스를 넘겼습니다` : r.count <= 0 ? '실뭉치가 다 떨어졌습니다' : `실뭉치 ${r.count}개. 보스 체력 ${r.stage.bossHp}에 모자랍니다`}</Text>
                <Text style={st.note}>
                  {r.win
                    ? `실밥 ${CONFIG.mini.winLint}개${r.stage.boss === 'hidden' ? `와 흰 실 ${CONFIG.mini.bigBossWhite}개` : ''}를 받았습니다.`
                    : '잃은 것은 없습니다. 달려서 레벨을 올리거나 펫을 키우면 더 많이 데리고 출발합니다.'}
                </Text>
                <View style={[s.row, { alignSelf: 'stretch' }]}>
                  <View style={{ flex: 1 }}>
                    <Btn ghost label="나가기" onPress={onClose} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Btn tone="gold" icon={ICON.bolt} label={r.win ? '다음 단계' : '다시 도전'} disabled={g.energy <= 0} onPress={begin} />
                  </View>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

/** 아래로 흘러가는 길: 가운데 점선과 양옆 풀밭의 덤불이 거리만큼 움직인다. */
function Road({ w, h, dist }: { w: number; h: number; dist: number }) {
  if (!w) return null;
  const dashes = Math.ceil(h / 90) + 1;
  const off = dist % 90;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[st.grass, { left: 0 }]} />
      <View style={[st.grass, { right: 0 }]} />
      {Array.from({ length: dashes }, (_, i) => (
        <View key={i} style={[st.dash, { left: w / 2 - 4, top: i * 90 + off - 90 }]} />
      ))}
      {Array.from({ length: dashes }, (_, i) => (
        <View key={`b${i}`}>
          <View style={[st.bush, { left: 4, top: i * 90 + ((dist * 1) % 90) - 60 }]} />
          <View style={[st.bush, { right: 4, top: i * 90 + ((dist * 1) % 90) - 15 }]} />
        </View>
      ))}
    </View>
  );
}

function GateView({ gate }: { gate: Gate }) {
  const bad = gate.kind === 'sub';
  return (
    <View style={[st.gate, { backgroundColor: bad ? 'rgba(217,83,74,0.88)' : gate.kind === 'mul' ? 'rgba(242,182,50,0.92)' : 'rgba(47,82,217,0.88)', borderColor: bad ? '#A8352D' : gate.kind === 'mul' ? C.goldDark : C.accentDark }]}>
      {bad ? <Image source={MONSTER_PORTRAIT.bug} style={st.gateBug} /> : <YarnIcon color="white" size={30} />}
      <Text style={[st.gateText, gate.kind === 'mul' && { color: '#4A3305' }]}>{gateLabel(gate)}</Text>
    </View>
  );
}

function Boss({ stage, y, w, hp }: { stage: MiniStage; y: number; w: number; hp: number }) {
  if (y < -220) return null;
  return (
    <View style={{ position: 'absolute', top: y - 150, left: w / 2 - 90, width: 180, alignItems: 'center', gap: 6 }} pointerEvents="none">
      <Text style={st.bossHp}>{hp}</Text>
      <View style={{ alignSelf: 'stretch' }}>
        <Bar value={hp} max={stage.bossHp} color={C.bad} height={14} />
      </View>
      <Image source={stage.boss === 'hidden' ? MONSTER_PORTRAIT.hidden : MONSTER_PORTRAIT.bug} style={[st.bossBody, hp <= 0 && { opacity: 0.35 }]} />
    </View>
  );
}

/** 내 캐릭터와 뒤따르는 실뭉치 무리. 무리는 14개까지만 그리고 수는 숫자로 보여준다. */
function Player({ x, y, count, skin, bob }: { x: number; y: number; count: number; skin: React.ComponentProps<typeof Image>['source']; bob: number }) {
  const n = Math.min(count, 14);
  return (
    <View accessibilityLabel={`실뭉치 ${count}개`} style={{ position: 'absolute', left: x, top: y }} pointerEvents="none">
      {Array.from({ length: n }, (_, k) => {
        const a = k * 2.4;
        const d = 20 + Math.sqrt(k) * 15;
        return (
          <View key={k} style={{ position: 'absolute', left: Math.cos(a) * d - 13, top: 34 + Math.abs(Math.sin(a)) * d + Math.sin(bob / 4 + k) * 2 }}>
            <YarnIcon color={CROWD[k % CROWD.length]} size={26} />
          </View>
        );
      })}
      <View style={[st.me, { top: -34 + bob }]}>
        <Image source={skin} style={{ width: '100%', height: '100%' }} />
      </View>
      <View style={st.countTag}>
        <Text style={st.countText}>{count}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.panel, borderBottomWidth: 3, borderBottomColor: C.line },
  energy: { fontSize: 16, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 16, fontWeight: '900', color: C.ink },
  field: { flex: 1, overflow: 'hidden', backgroundColor: '#E4DAC2' },
  grass: { position: 'absolute', top: 0, bottom: 0, width: 30, backgroundColor: '#B9D2A8' },
  dash: { position: 'absolute', width: 8, height: 44, borderRadius: 4, backgroundColor: '#F7F1E2' },
  bush: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#8DB58A' },
  row: { position: 'absolute', left: 36, right: 36, flexDirection: 'row', gap: 10 },
  gate: { flex: 1, height: 68, borderRadius: 18, borderWidth: 3, borderBottomWidth: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  gateText: { fontSize: 28, fontWeight: '900', color: '#FFFFFF' },
  gateBug: { width: 34, height: 34, borderRadius: 17 },
  me: { position: 'absolute', left: -34, width: 68, height: 68, borderRadius: 34, overflow: 'hidden', borderWidth: 4, borderColor: C.accent, backgroundColor: C.cream },
  countTag: { position: 'absolute', left: -30, top: -66, width: 60, alignItems: 'center', backgroundColor: C.ink, borderRadius: 12, paddingVertical: 2 },
  countText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  pop: { position: 'absolute', width: 120, textAlign: 'center', fontSize: 30, fontWeight: '900' },
  pad: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  hint: { position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 14, fontWeight: '800', color: C.ink },
  bossHp: { fontSize: 26, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  bossBody: { width: 120, height: 120, borderRadius: 34, borderWidth: 4, borderColor: C.bad },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(39,48,74,0.35)' },
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 10, backgroundColor: C.panel, borderRadius: 24, borderWidth: 3, borderBottomWidth: 7, borderColor: C.shade, padding: 18 },
  bossFace: { width: 110, height: 110, borderRadius: 30, borderWidth: 4, borderColor: C.bad },
  big: { fontSize: 18, fontWeight: '900', color: C.ink, textAlign: 'center' },
  sub: { fontSize: 15, fontWeight: '800', color: C.ink },
  note: { fontSize: 13, color: C.mute, textAlign: 'center', lineHeight: 19 },
});
