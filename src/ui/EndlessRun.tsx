import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { CONFIG, activePet, endlessFinish, endlessGap, endlessLint, endlessScore, endlessSpeed, miniStart } from '../game';
import type { YarnColor } from '../game';
import { useStore } from '../state/store';
import { Btn, Ribbon, YarnIcon, s } from './bits';
import { CHAR_PORTRAIT, ICON, MONSTER_PORTRAIT } from './images';
import { C } from './theme';
import { canGL } from '../three/canGL';
import { Runner3D } from '../three/Runner3D';

/**
 * 무한 달리기(펭귄 게임식). 3줄 길을 계속 달리며 좀벌레를 피하고 실뭉치를 줍는다. 부딪히면 끝.
 * 점수·속도·보상 규칙은 src/game/minigame.ts 의 endless* 에 있다. 장애물 배치는 판마다 무작위.
 * 화면 왼쪽을 누르면 한 줄 왼쪽, 오른쪽을 누르면 한 줄 오른쪽.
 * 그림은 3D(src/three/Runner3D.tsx, 캐릭터 뒤 시점)이고, 3D 를 못 쓰는 브라우저에서만 위에서 본 2D 로 대신한다.
 */
type Thing = { lane: 0 | 1 | 2; kind: 'bug' | 'yarn' | 'boost'; color: YarnColor; taken?: boolean };
type Row = { at: number; things: Thing[] };
/** x: 지금 있는 줄(0~2, 옮기는 중에는 소수) */
type Game = { t: number; d: number; lane: 0 | 1 | 2; x: number; y: number; jump: number; rows: Row[]; nextAt: number; yarns: number; over: boolean; overT: number; hud: number; boost: number; pop: { text: string; age: number } | null };
/** 앞으로 이만큼(m)까지 장애물을 미리 깔아 둔다. 3D 시야보다 길어야 한다. */
const AHEAD_M = 60;

const PX_PER_M = 34;
const COLORS: YarnColor[] = ['blue', 'green', 'pink', 'orange'];

function makeRow(at: number, d: number): Row {
  // 갈수록 좀벌레 둘짜리 줄이 많아진다. 셋 다 막는 줄은 만들지 않는다.
  const two = Math.random() < Math.min(0.55, 0.15 + d / 1500);
  const lanes: (0 | 1 | 2)[] = [0, 1, 2].sort(() => Math.random() - 0.5) as (0 | 1 | 2)[];
  const bugs = lanes.slice(0, two ? 2 : 1);
  const free = lanes.filter((l) => !bugs.includes(l));
  const things: Thing[] = bugs.map((lane) => ({ lane, kind: 'bug', color: 'blue' }));
  if (Math.random() < 0.35) things.push({ lane: free[0], kind: 'yarn', color: pickColor() });
  return { at, things };
}
const pickColor = (): YarnColor => (Math.random() < CONFIG.endless.goldChance ? 'gold' : COLORS[Math.floor(Math.random() * COLORS.length)]);
/** 장애물 줄 사이에 한 줄로 늘어선 실뭉치. 따라가며 줍는 맛을 준다. */
function makeTrail(from: number, to: number): Row[] {
  const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
  const color = pickColor();
  const out: Row[] = [];
  for (let at = from + 1.4; at < to - 1.4; at += 1.3) out.push({ at, things: [{ lane, kind: 'yarn', color: color === 'gold' && out.length ? 'orange' : color }] });
  // 실뭉치 줄 끝에 가끔 부스터(별)
  if (out.length > 2 && Math.random() < CONFIG.endless.boostChance) out[out.length - 1].things[0] = { lane, kind: 'boost', color: 'gold' };
  return out;
}

export function EndlessRun({ w, h, onExit }: { w: number; h: number; onExit: () => void }) {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const skin = useStore((st) => st.skin);
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [, setFrame] = useState(0);
  const gl = canGL();
  const game = useRef<Game | null>(null);
  const result = useRef({ score: 0, record: false });
  const laneX = (l: number) => w * (0.2 + l * 0.3);
  const playerY = h - 150;

  const begin = () => {
    if (g.energy <= 0) return;
    act(miniStart);
    const firstAt = CONFIG.endless.firstGapM;
    game.current = { t: 0, d: 0, lane: 1, x: 1, y: 0, jump: -1, rows: [...makeTrail(4, firstAt), makeRow(firstAt, 0)], nextAt: firstAt + endlessGap(0), yarns: 0, over: false, overT: 0, hud: 0, boost: 0, pop: null };
    setPhase('run');
  };

  /** 한 프레임 진행. 3D 에서는 Runner3D 가, 2D 에서는 아래 타이머가 부른다. */
  const advance = (dt: number) => {
    const gm = game.current;
    if (!gm || phase !== 'run') return;
    const E = CONFIG.endless;
    if (gm.over) {
      // 부딪힌 뒤 잠깐 그 장면을 보여주고 결과로 넘어간다
      gm.overT += dt;
      if (gm.overT > 0.9) {
        const score = endlessScore(gm.d, gm.yarns);
        result.current = { score, record: score > (g.mini.best ?? 0) };
        act((x) => endlessFinish(x, score));
        setPhase('over');
      }
      return;
    }
    gm.t += dt;
    const wasBoost = gm.boost > 0;
    gm.boost = Math.max(0, gm.boost - dt);
    gm.d += endlessSpeed(gm.t) * (gm.boost > 0 ? 1.35 : 1) * dt;
    gm.x += (gm.lane - gm.x) * Math.min(1, dt * 16);
    if (gm.jump >= 0) {
      gm.jump += dt;
      const p = gm.jump / E.jumpSec;
      gm.y = p >= 1 ? 0 : 4 * E.jumpM * p * (1 - p);
      if (p >= 1) gm.jump = -1;
    }
    if (gm.pop && (gm.pop.age += dt) > 0.7) gm.pop = null;
    let changed = false;
    while (gm.nextAt < gm.d + AHEAD_M) {
      const gap = endlessGap(gm.nextAt);
      gm.rows.push(makeRow(gm.nextAt, gm.nextAt));
      if (Math.random() < E.trailChance) gm.rows.push(...makeTrail(gm.nextAt, gm.nextAt + gap));
      gm.nextAt += gap;
      changed = true;
    }
    // 내 위치를 지나는 줄을 판정한다. 충분히 높이 뛰었으면 좀벌레를 넘는다.
    const myLane = Math.round(gm.x);
    for (const row of gm.rows) {
      if (row.at > gm.d + 0.35 || row.at < gm.d - 0.45) continue;
      for (const th of row.things) {
        // 부스터 중에는 옆 줄 실뭉치까지 끌어온다
        const reach = gm.boost > 0 && th.kind === 'yarn' ? 1 : 0;
        if (th.taken || Math.abs(th.lane - myLane) > reach) continue;
        if (th.kind === 'boost') {
          th.taken = true;
          gm.boost = E.boostSec;
          gm.pop = { text: '부스터!', age: 0 };
          changed = true;
          continue;
        }
        if (th.kind === 'yarn') {
          if (gm.y > E.clearM + 0.4) continue;
          th.taken = true;
          const n = th.color === 'gold' ? E.goldWorth : 1;
          gm.yarns += n;
          gm.pop = { text: `+${n * E.yarnScore}`, age: 0 };
          changed = true;
        } else if (gm.y < E.clearM && gm.boost > 0) {
          // 부스터 중에는 좀벌레를 튕겨낸다
          th.taken = true;
          gm.pop = { text: '퉁!', age: 0 };
          changed = true;
        } else if (gm.y < E.clearM) {
          gm.over = true;
          changed = true;
        }
      }
    }
    const kept = gm.rows.filter((r) => r.at > gm.d - 6);
    if (kept.length !== gm.rows.length) {
      gm.rows = kept;
      changed = true;
    }
    // 3D 는 스스로 움직이므로 점수판과 물건 목록이 바뀔 때만 다시 그린다. 2D 는 매 프레임.
    gm.hud += dt;
    if (wasBoost !== gm.boost > 0) changed = true;
    if (!gl || changed || gm.hud > 0.12) {
      gm.hud = 0;
      setFrame((n) => n + 1);
    }
  };
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  useEffect(() => {
    if (phase !== 'run' || gl) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      advanceRef.current(Math.min(0.05, last ? (now - last) / 1000 : 0));
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, gl]);

  const gm = game.current;
  const move = (dir: -1 | 1) => {
    if (gm && phase === 'run' && !gm.over) gm.lane = Math.max(0, Math.min(2, gm.lane + dir)) as 0 | 1 | 2;
  };
  const jump = () => {
    if (gm && phase === 'run' && !gm.over && gm.jump < 0) gm.jump = 0;
  };
  /** 손가락을 댄 자리. 뗄 때 위로 밀었으면 점프, 옆으로 밀었으면 그쪽, 그냥 눌렀으면 누른 쪽으로 간다. */
  const touch = useRef({ x: 0, y: 0, side: 1 as -1 | 1 });
  const pet = activePet(g);
  const off = gm ? (gm.d * PX_PER_M) % 80 : 0;

  return (
    <View style={StyleSheet.absoluteFill}>
      {gl ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Runner3D game={game} advance={(dt) => advanceRef.current(dt)} pet={pet?.type ?? null} />
        </View>
      ) : (
        <>
      {/* 길: 줄 구분선 두 개가 아래로 흐른다 */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#DCE7EF' }]} pointerEvents="none">
        {[0.35, 0.65].map((f) =>
          Array.from({ length: Math.ceil(h / 80) + 1 }, (_, i) => <View key={`${f}-${i}`} style={[st.dash, { left: w * f - 3, top: i * 80 + off - 80 }]} />),
        )}
        <View style={[st.snow, { left: 0 }]} />
        <View style={[st.snow, { right: 0 }]} />
      </View>

      {gm
        ? gm.rows.map((row) =>
            row.things.map((th, i) => {
              if (th.taken) return null;
              const y = playerY - (row.at - gm.d) * PX_PER_M;
              if (y < -60 || y > h + 40) return null;
              if (th.kind === 'boost')
                return <Image key={`${row.at}-${i}`} source={ICON.star} style={{ position: 'absolute', left: laneX(th.lane) - 20, top: y - 20, width: 40, height: 40 }} />;
              return th.kind === 'bug' ? (
                <Image key={`${row.at}-${i}`} source={MONSTER_PORTRAIT.bug} style={[st.bug, { left: laneX(th.lane) - 28, top: y - 28 }]} />
              ) : (
                <View key={`${row.at}-${i}`} style={{ position: 'absolute', left: laneX(th.lane) - 18, top: y - 18 }} pointerEvents="none">
                  <YarnIcon color={th.color} size={36} />
                </View>
              );
            }),
          )
        : null}

      {gm ? (
        <View style={[st.me, { left: laneX(gm.x) - 32, top: playerY - 32 + Math.sin(gm.d * 1.4) * 3 }]} pointerEvents="none">
          <Image source={CHAR_PORTRAIT[skin]} style={{ width: '100%', height: '100%' }} />
        </View>
      ) : null}

        </>
      )}

      {phase === 'run' && gm ? (
        <>
          <View style={st.score} pointerEvents="none">
            <Text style={st.scoreText}>{endlessScore(gm.d, gm.yarns)}</Text>
            <Text style={st.scoreSub}>최고 {Math.max(g.mini.best ?? 0, endlessScore(gm.d, gm.yarns))}</Text>
          </View>
          {gm.boost > 0 ? (
            <View style={st.boost} pointerEvents="none">
              <Image source={ICON.star} style={{ width: 22, height: 22 }} />
              <Text style={st.boostText}>{gm.boost.toFixed(1)}</Text>
            </View>
          ) : null}
          <View style={st.yarns} pointerEvents="none">
            <YarnIcon color="orange" size={24} />
            <Text style={st.yarnsText}>{gm.yarns}</Text>
          </View>
          {gm.pop ? (
            <Text style={[st.pop, { top: h * 0.52 - gm.pop.age * 60, opacity: 1 - gm.pop.age / 0.7 }]} pointerEvents="none">
              {gm.pop.text}
            </Text>
          ) : null}
          <View
            accessibilityLabel="조작판"
            style={StyleSheet.absoluteFill}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, side: e.nativeEvent.locationX < w / 2 ? -1 : 1 };
            }}
            onResponderRelease={(e) => {
              const dx = e.nativeEvent.pageX - touch.current.x;
              const dy = e.nativeEvent.pageY - touch.current.y;
              if (dy < -28 && Math.abs(dy) > Math.abs(dx)) jump();
              else if (Math.abs(dx) > 24) move(dx < 0 ? -1 : 1);
              else move(touch.current.side);
            }}
          />
          <View style={st.jumpBox}>
            <Btn small tone="gold" label="점프" onPress={jump} />
          </View>
          {gm.t < 4 ? (
            <Text style={st.hint} pointerEvents="none">
              좌우를 누르거나 밀어 줄을 옮기고, 위로 밀면 점프합니다
            </Text>
          ) : null}
        </>
      ) : null}

      {phase !== 'run' ? (
        <View style={st.center}>
          <View style={st.card}>
            <Ribbon title={phase === 'over' ? (result.current.record ? '최고 기록' : '끝') : '무한 달리기'} />
            {phase === 'over' ? (
              <>
                <Text style={st.big}>{result.current.score}점</Text>
                <Text style={st.note}>
                  실밥 {endlessLint(result.current.score)}개{result.current.record ? ', 최고 기록 보상 흰 실 1개' : ''}를 받았습니다. 최고 기록 {Math.max(g.mini.best ?? 0, result.current.score)}점.
                </Text>
              </>
            ) : (
              <>
                <Image source={MONSTER_PORTRAIT.bug} style={st.face} />
                <Text style={st.big}>최고 기록 {g.mini.best ?? 0}점</Text>
                <Text style={st.note}>좀벌레는 피하거나 뛰어넘고, 실뭉치를 주우며 멀리 갑니다. 별을 먹으면 잠깐 무적입니다. 갈수록 빨라집니다. 점수 {CONFIG.endless.lintPer}점마다 실밥 1개.</Text>
              </>
            )}
            <View style={[s.row, { alignSelf: 'stretch' }]}>
              <View style={{ flex: 1 }}>
                <Btn ghost label="돌아가기" onPress={onExit} />
              </View>
              <View style={{ flex: 1 }}>
                <Btn tone="gold" icon={ICON.bolt} label={phase === 'over' ? '다시 달리기' : '시작'} disabled={g.energy <= 0 || !w} onPress={begin} />
              </View>
            </View>
            {g.energy <= 0 ? <Text style={st.note}>번개가 없습니다. 운동 기록을 반영하면 생깁니다.</Text> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  dash: { position: 'absolute', width: 6, height: 40, borderRadius: 3, backgroundColor: '#FFFFFF' },
  snow: { position: 'absolute', top: 0, bottom: 0, width: 18, backgroundColor: '#F4F8FB' },
  bug: { position: 'absolute', width: 56, height: 56, borderRadius: 18, borderWidth: 3, borderColor: C.bad },
  me: { position: 'absolute', width: 64, height: 64, borderRadius: 32, overflow: 'hidden', borderWidth: 4, borderColor: C.accent, backgroundColor: C.cream },
  score: { position: 'absolute', top: 10, right: 12, alignItems: 'flex-end' },
  yarns: { position: 'absolute', top: 14, left: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(39,48,74,0.8)', borderRadius: 999, paddingLeft: 6, paddingRight: 12, paddingVertical: 3 },
  yarnsText: { fontSize: 16, fontWeight: '900', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  boost: { position: 'absolute', top: 52, left: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.gold, borderRadius: 999, paddingLeft: 6, paddingRight: 12, paddingVertical: 3 },
  boostText: { fontSize: 15, fontWeight: '900', color: '#4A3305', fontVariant: ['tabular-nums'] },
  pop: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 26, fontWeight: '900', color: C.goldDark },
  jumpBox: { position: 'absolute', right: 14, bottom: 18, width: 96 },
  scoreText: { fontSize: 40, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  scoreSub: { fontSize: 13, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  hint: { position: 'absolute', left: 0, right: 0, bottom: 76, textAlign: 'center', fontSize: 14, fontWeight: '800', color: C.ink },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(39,48,74,0.35)' },
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 10, backgroundColor: C.panel, borderRadius: 24, borderWidth: 3, borderBottomWidth: 7, borderColor: C.shade, padding: 18 },
  face: { width: 100, height: 100, borderRadius: 28, borderWidth: 4, borderColor: C.bad },
  big: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center' },
  note: { fontSize: 13, color: C.mute, textAlign: 'center', lineHeight: 19 },
});
