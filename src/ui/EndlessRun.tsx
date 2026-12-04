import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { CONFIG, endlessFinish, endlessGap, endlessLint, endlessScore, endlessSpeed, miniStart } from '../game';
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
type Thing = { lane: 0 | 1 | 2; kind: 'bug' | 'yarn'; color: YarnColor; taken?: boolean };
type Row = { at: number; things: Thing[] };
/** x: 지금 있는 줄(0~2, 옮기는 중에는 소수) */
type Game = { t: number; d: number; lane: 0 | 1 | 2; x: number; rows: Row[]; nextAt: number; yarns: number; over: boolean; hud: number };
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
  if (Math.random() < 0.6) things.push({ lane: free[0], kind: 'yarn', color: COLORS[Math.floor(Math.random() * COLORS.length)] });
  return { at, things };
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
    game.current = { t: 0, d: 0, lane: 1, x: 1, rows: [makeRow(firstAt, 0)], nextAt: firstAt + endlessGap(0), yarns: 0, over: false, hud: 0 };
    setPhase('run');
  };

  /** 한 프레임 진행. 3D 에서는 Runner3D 가, 2D 에서는 아래 타이머가 부른다. */
  const advance = (dt: number) => {
    const gm = game.current;
    if (!gm || gm.over || phase !== 'run') return;
    gm.t += dt;
    gm.d += endlessSpeed(gm.t) * dt;
    gm.x += (gm.lane - gm.x) * Math.min(1, dt * 16);
    let changed = false;
    while (gm.nextAt < gm.d + AHEAD_M) {
      gm.rows.push(makeRow(gm.nextAt, gm.nextAt));
      gm.nextAt += endlessGap(gm.nextAt);
      changed = true;
    }
    // 내 위치를 지나는 줄을 판정한다
    const myLane = Math.round(gm.x);
    for (const row of gm.rows) {
      if (row.at > gm.d + 0.35 || row.at < gm.d - 0.45) continue;
      for (const th of row.things) {
        if (th.taken || th.lane !== myLane) continue;
        if (th.kind === 'yarn') {
          th.taken = true;
          gm.yarns++;
          changed = true;
        } else {
          gm.over = true;
        }
      }
    }
    const kept = gm.rows.filter((r) => r.at > gm.d - 6);
    if (kept.length !== gm.rows.length) {
      gm.rows = kept;
      changed = true;
    }
    if (gm.over) {
      const score = endlessScore(gm.d, gm.yarns);
      result.current = { score, record: score > (g.mini.best ?? 0) };
      act((x) => endlessFinish(x, score));
      setPhase('over');
      return;
    }
    // 3D 는 스스로 움직이므로 점수판과 물건 목록이 바뀔 때만 다시 그린다. 2D 는 매 프레임.
    gm.hud += dt;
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
    if (gm && phase === 'run') gm.lane = Math.max(0, Math.min(2, gm.lane + dir)) as 0 | 1 | 2;
  };
  const off = gm ? (gm.d * PX_PER_M) % 80 : 0;

  return (
    <View style={StyleSheet.absoluteFill}>
      {gl ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Runner3D game={game} advance={(dt) => advanceRef.current(dt)} />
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
            <Text style={st.scoreSub}>
              {Math.floor(gm.d)}m · 실뭉치 {gm.yarns}
            </Text>
          </View>
          <View
            accessibilityLabel="조작판"
            style={StyleSheet.absoluteFill}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => move(e.nativeEvent.locationX < w / 2 ? -1 : 1)}
          />
          {gm.t < 3 ? (
            <Text style={st.hint} pointerEvents="none">
              화면 왼쪽·오른쪽을 눌러 한 줄씩 옮깁니다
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
                <Text style={st.note}>좀벌레를 피하고 실뭉치를 주우며 멀리 갑니다. 갈수록 빨라집니다. 점수 {CONFIG.endless.lintPer}점마다 실밥 1개.</Text>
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
  score: { position: 'absolute', top: 10, alignSelf: 'center', alignItems: 'center', backgroundColor: 'rgba(255,253,247,0.92)', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4, borderWidth: 2, borderColor: C.shade },
  scoreText: { fontSize: 34, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  scoreSub: { fontSize: 13, fontWeight: '800', color: C.mute, fontVariant: ['tabular-nums'] },
  hint: { position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', fontSize: 14, fontWeight: '800', color: C.ink },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(39,48,74,0.35)' },
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 10, backgroundColor: C.panel, borderRadius: 24, borderWidth: 3, borderBottomWidth: 7, borderColor: C.shade, padding: 18 },
  face: { width: 100, height: 100, borderRadius: 28, borderWidth: 4, borderColor: C.bad },
  big: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center' },
  note: { fontSize: 13, color: C.mute, textAlign: 'center', lineHeight: 19 },
});
