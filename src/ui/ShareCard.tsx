import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { RouteLine } from './RouteLine';
import { ROUTE_LOOK } from './routeFit';
import type { RouteLook } from './routeFit';
import { THEMES, noteCardShared, teamScore } from '../game';
import type { RunReport, Workout } from '../game';
import { canShareCard, shareCard } from '../services/shareCard';
import { useStore } from '../state/store';
import { Btn, s } from './bits';
import { CHAR_FULL } from './images';
import { C } from './theme';

/**
 * 운동 인증 카드. 인스타 스토리 비율(9:16)로 그리고 1080×1920 그림으로 찍어 공유한다.
 * 운동 기록만 싣는다: 실·아이템 같은 게임 보상은 넣지 않는다. 설계는 docs/DESIGN_ROOM_CARD.md.
 * 고르는 것 셋: 바탕(포스터·투명·지도·크루), 지도 모양(선만·지도·밤), 보여줄 기록(최대 4개, 먼저 고른 것이 크게).
 */
type Kind = 'poster' | 'sticker' | 'route' | 'crew';
const KINDS: { id: Kind; name: string }[] = [
  { id: 'poster', name: '포스터' },
  { id: 'sticker', name: '투명' },
  { id: 'route', name: '지도' },
  { id: 'crew', name: '크루' },
];
const LOOKS = Object.keys(ROUTE_LOOK) as RouteLook[];
const W = 300;
const H = (W * 16) / 9;
const MAX_PICKS = 4;

type MetricId = 'dist' | 'time' | 'pace' | 'kcal' | 'hr' | 'cadence' | 'climb' | 'start';
type Metric = { id: MetricId; label: string; value: string; unit: string };
const two = (n: number) => String(n).padStart(2, '0');

/** 이 운동에서 보여줄 수 있는 기록들. 건강 앱에 값이 없는 것은 빠진다. */
function metricsOf(w: Workout): Metric[] {
  const out: Metric[] = [];
  const run = w.kind === 'run' && w.distanceKm > 0;
  if (run) out.push({ id: 'dist', label: '거리', value: `${w.distanceKm}`, unit: 'km' });
  const min = Math.round(w.durationMin);
  out.push({ id: 'time', label: '시간', value: min >= 60 ? `${Math.floor(min / 60)}:${two(min % 60)}` : `${min}`, unit: min >= 60 ? '시간' : '분' });
  if (run && w.durationMin) {
    const p = w.durationMin / w.distanceKm;
    out.push({ id: 'pace', label: '페이스', value: `${Math.floor(p)}'${two(Math.round((p % 1) * 60) % 60)}"`, unit: '/km' });
  }
  if (w.kcal) out.push({ id: 'kcal', label: '칼로리', value: `${w.kcal}`, unit: 'kcal' });
  if (w.avgHr) out.push({ id: 'hr', label: '평균 심박', value: `${w.avgHr}`, unit: 'bpm' });
  if (w.cadence) out.push({ id: 'cadence', label: '케이던스', value: `${w.cadence}`, unit: 'spm' });
  if (w.climbM) out.push({ id: 'climb', label: '오른 높이', value: `${w.climbM}`, unit: 'm' });
  if (w.startMin !== undefined) out.push({ id: 'start', label: '시작', value: `${two(Math.floor(w.startMin / 60))}:${two(w.startMin % 60)}`, unit: '' });
  return out;
}

export function ShareCard({ report, onClose }: { report: RunReport | null; onClose: () => void }) {
  const g = useStore((x) => x.game);
  const act = useStore((x) => x.act);
  const skin = useStore((x) => x.skin);
  const [kind, setKind] = useState<Kind>('poster');
  const [look, setLook] = useState<RouteLook>('map');
  const [photo, setPhoto] = useState<string | null>(null);
  const [face, setFace] = useState(true);
  const [picks, setPicks] = useState<MetricId[] | null>(null);
  const [msg, setMsg] = useState('');
  const card = useRef<ComponentRef<typeof View>>(null);
  if (!report) return null;

  const w = report.workout;
  const all = metricsOf(w);
  const chosen = (picks ?? all.slice(0, 3).map((m) => m.id)).filter((id) => all.some((m) => m.id === id));
  const shown = chosen.map((id) => all.find((m) => m.id === id)).filter((m): m is Metric => !!m);
  const [big, ...rest] = shown;
  const toggle = (id: MetricId) => {
    if (chosen.includes(id)) setPicks(chosen.length > 1 ? chosen.filter((x) => x !== id) : chosen);
    else if (chosen.length < MAX_PICKS) setPicks([...chosen, id]);
    else setMsg(`기록은 ${MAX_PICKS}개까지 고를 수 있습니다.`);
  };

  const hasRoute = !!w.route && w.route.length > 1;
  const kinds = KINDS.filter((k) => k.id !== 'route' || hasRoute);
  const th = THEMES[g.week.theme];
  const L = ROUTE_LOOK[look];
  // 사진을 깔 수 있는 곳: 투명 카드, 선만 그리는 지도
  const photoOk = kind === 'sticker' || (kind === 'route' && look === 'line');
  const onPhoto = photoOk && !!photo;
  const night = kind === 'route' && look === 'night';
  const dark = kind === 'poster' || onPhoto || night;
  const ink = dark ? '#FFFFFF' : C.ink;
  const bg = kind === 'poster' ? C.accent : kind === 'sticker' ? 'transparent' : night ? (L.bg ?? C.bg) : kind === 'route' && look === 'map' ? (L.bg ?? C.bg) : C.bg;
  const day = new Date(g.day * 86_400_000);
  const date = `${day.getUTCFullYear()}.${two(day.getUTCMonth() + 1)}.${two(day.getUTCDate())}`;

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };
  const share = async () => {
    setMsg('');
    try {
      if (await shareCard(card)) act(noteCardShared);
      else setMsg(canShareCard ? '이 기기에서는 공유할 수 없습니다.' : '그림 저장과 공유는 아이폰 앱에서 됩니다. 여기서는 모양만 확인합니다.');
    } catch {
      setMsg('카드를 만들지 못했습니다. 다시 해 보세요.');
    }
  };

  const Stats = ({ size = 76, color = ink }: { size?: number; color?: string }) => (
    <View style={{ gap: 6 }}>
      <Text style={[st.label, { color, opacity: 0.8 }]}>{w.label}</Text>
      {big ? (
        <Text style={[st.big, { color, fontSize: size, lineHeight: size * 1.05 }]}>
          {big.value}
          <Text style={{ fontSize: size * 0.34 }}> {big.unit}</Text>
        </Text>
      ) : null}
      {rest.length ? (
        <View style={st.cells}>
          {rest.map((m) => (
            <View key={m.id} style={st.cell}>
              <Text style={[st.cellV, { color }]}>
                {m.value}
                <Text style={st.cellU}> {m.unit}</Text>
              </Text>
              <Text style={[st.cellL, { color }]}>{m.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
  const Me = ({ w: cw, h: ch }: { w: number; h: number }) => (face ? <Image source={CHAR_FULL[skin]} resizeMode="contain" style={{ width: cw, height: ch }} /> : null);

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <View style={s.sheetBack}>
        <View style={[s.sheet, { alignItems: 'center' }]}>
          <View style={[s.row, { justifyContent: 'space-between', alignSelf: 'stretch' }]}>
            <Text style={s.sheetTitle}>인증 카드</Text>
            <Btn small ghost label="닫기" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ alignItems: 'center', gap: 12 }} showsVerticalScrollIndicator={false}>
            {/* 찍히는 카드. 투명 카드는 바탕이 없어서 옅은 회색 위에 보여준다. */}
            <View style={kind === 'sticker' && !photo ? st.clear : undefined}>
              <View ref={card} collapsable={false} style={[st.card, { backgroundColor: bg }]}>
                {onPhoto && photo ? <Image source={{ uri: photo }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
                {onPhoto ? <View style={st.shade} /> : null}
                {kind === 'route' && w.route ? (
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <RouteLine route={w.route} w={W} h={H * 0.66} look={look} color={onPhoto ? '#FFFFFF' : undefined} />
                  </View>
                ) : null}
                <View style={st.head}>
                  <Text style={[st.brand, { color: ink }]}>TRI.BE Race</Text>
                  <Text style={[st.date, { color: ink }]}>{date}</Text>
                </View>

                {kind === 'poster' ? (
                  <>
                    <View style={st.hero}>
                      <Me w={W * 0.78} h={H * 0.5} />
                    </View>
                    <View style={st.foot}>
                      <Stats />
                    </View>
                  </>
                ) : null}

                {kind === 'sticker' ? (
                  <View style={[st.foot, { flex: 1, justifyContent: 'flex-end' }]}>
                    <View style={[s.row, { alignItems: 'flex-end', gap: 10 }]}>
                      <Me w={72} h={110} />
                      <View style={{ flex: 1 }}>
                        <Stats size={62} />
                      </View>
                    </View>
                  </View>
                ) : null}

                {kind === 'route' ? (
                  <View style={{ flex: 1, justifyContent: 'flex-end' }}>
                    <View style={[st.foot, look !== 'line' && st.panel, night && { backgroundColor: '#1E2540' }]}>
                      <View style={[s.row, { alignItems: 'flex-end', gap: 8 }]}>
                        <View style={{ flex: 1 }}>
                          <Stats size={60} />
                        </View>
                        <Me w={56} h={86} />
                      </View>
                    </View>
                  </View>
                ) : null}

                {kind === 'crew' ? (
                  <View style={[st.foot, { flex: 1, justifyContent: 'center', gap: 14 }]}>
                    <Text style={[st.label, { color: C.mute }]}>이번 주 대항전 · {th.name}</Text>
                    <View style={st.vs}>
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text style={st.team}>TRI.BE</Text>
                        <Text style={[st.score, { color: C.accent }]}>{teamScore(g.week.ours, g.week.theme)}</Text>
                      </View>
                      <Text style={st.vsText}>VS</Text>
                      <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text style={st.team} numberOfLines={1}>
                          {g.week.oppName}
                        </Text>
                        <Text style={st.score}>{teamScore(g.week.opp, g.week.theme)}</Text>
                      </View>
                    </View>
                    <View style={[s.row, { gap: 10 }]}>
                      <Me w={80} h={120} />
                      <View style={{ flex: 1 }}>
                        <Stats size={54} />
                        <Text style={[st.cellL, { color: C.ink, marginTop: 6 }]}>연속 {report.streak}일</Text>
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={st.group}>
              <Text style={st.groupName}>바탕</Text>
              <View style={s.wrap}>
                {kinds.map((k) => (
                  <Btn key={k.id} small ghost={kind !== k.id} label={k.name} onPress={() => setKind(k.id)} />
                ))}
              </View>
            </View>
            {kind === 'route' ? (
              <View style={st.group}>
                <Text style={st.groupName}>지도 모양</Text>
                <View style={s.wrap}>
                  {LOOKS.map((id) => (
                    <Btn key={id} small ghost={look !== id} label={ROUTE_LOOK[id].name} onPress={() => setLook(id)} />
                  ))}
                </View>
              </View>
            ) : null}
            <View style={st.group}>
              <Text style={st.groupName}>보여줄 기록 · 먼저 고른 것이 크게 나옵니다</Text>
              <View style={s.wrap}>
                {all.map((m) => (
                  <Btn key={m.id} small ghost={!chosen.includes(m.id)} label={m.label} onPress={() => toggle(m.id)} />
                ))}
              </View>
            </View>
            <View style={s.wrap}>
              <Btn small ghost label={face ? '캐릭터 빼기' : '캐릭터 넣기'} onPress={() => setFace(!face)} />
              {photoOk ? <Btn small ghost label={photo ? '다른 사진 고르기' : '내 사진 깔기'} onPress={pick} /> : null}
            </View>
            {msg ? <Text style={{ fontSize: 13, color: C.accentDark, fontWeight: '700', textAlign: 'center' }}>{msg}</Text> : null}
            <View style={{ alignSelf: 'stretch' }}>
              <Btn tone="gold" label="저장·공유" onPress={share} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  clear: { backgroundColor: '#C9CED6', borderRadius: 18 },
  card: { width: W, height: H, borderRadius: 18, overflow: 'hidden' },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(20,24,40,0.38)' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  brand: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },
  date: { fontSize: 12, fontWeight: '700', opacity: 0.85 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  foot: { padding: 18, gap: 8 },
  panel: { backgroundColor: C.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  big: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, fontWeight: '800' },
  cells: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  cell: { minWidth: 56 },
  cellV: { fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  cellU: { fontSize: 11, fontWeight: '800' },
  cellL: { fontSize: 11, fontWeight: '700', opacity: 0.75 },
  vs: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.panel, borderRadius: 18, borderWidth: 2, borderColor: C.line, paddingVertical: 14 },
  team: { fontSize: 12, fontWeight: '800', color: C.mute },
  score: { fontSize: 40, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  vsText: { fontSize: 14, fontWeight: '900', color: C.goldDark },
  group: { alignSelf: 'stretch', gap: 6 },
  groupName: { fontSize: 12, fontWeight: '800', color: C.mute },
});
