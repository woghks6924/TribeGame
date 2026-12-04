import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { RouteLine } from './RouteLine';
import { SHOES, THEMES, YARN, activePet, noteCardShared, teamScore } from '../game';
import type { RunReport, YarnColor } from '../game';
import { canShareCard, shareCard } from '../services/shareCard';
import { useStore } from '../state/store';
import { Btn, YarnIcon, s } from './bits';
import { CHAR_FULL, PET_PORTRAIT, ROOM_IMG } from './images';
import { C } from './theme';

/**
 * 운동 인증 카드. 인스타 스토리 비율(9:16)로 그리고 1080×1920 그림으로 찍어 공유한다.
 * 템플릿 4개: 포스터(캐릭터), 스티커(내 사진 위), 길(경로), 크루(대항전). 설계는 docs/DESIGN_ROOM_CARD.md.
 */
type Kind = 'poster' | 'sticker' | 'route' | 'crew';
const KINDS: { id: Kind; name: string }[] = [
  { id: 'poster', name: '포스터' },
  { id: 'sticker', name: '스티커' },
  { id: 'route', name: '길' },
  { id: 'crew', name: '크루' },
];
const W = 300;
const H = (W * 16) / 9;

function pace(km: number, min: number) {
  if (!km || !min) return '';
  const p = min / km;
  return `${Math.floor(p)}'${String(Math.round((p % 1) * 60)).padStart(2, '0')}"`;
}

export function ShareCard({ report, onClose }: { report: RunReport | null; onClose: () => void }) {
  const g = useStore((x) => x.game);
  const act = useStore((x) => x.act);
  const skin = useStore((x) => x.skin);
  const [kind, setKind] = useState<Kind>('poster');
  const [photo, setPhoto] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const card = useRef<ComponentRef<typeof View>>(null);
  if (!report) return null;

  const w = report.workout;
  const isRun = w.kind === 'run';
  const big = isRun ? `${w.distanceKm}` : `${w.durationMin}`;
  const unit = isRun ? 'km' : '분';
  const sub = isRun ? `${w.durationMin}분 · ${pace(w.distanceKm, w.durationMin)}/km` : w.label;
  const yarns = Object.keys(report.yarn) as YarnColor[];
  const pet = activePet(g);
  const shoe = g.shoes.wearing;
  const hasRoute = !!w.route && w.route.length > 1;
  const kinds = KINDS.filter((k) => k.id !== 'route' || hasRoute);
  const th = THEMES[g.week.theme];
  const dark = kind === 'poster' || (kind === 'sticker' && !!photo);
  const ink = dark ? '#FFFFFF' : C.ink;
  const day = new Date(g.day * 86_400_000);
  const date = `${day.getUTCFullYear()}.${String(day.getUTCMonth() + 1).padStart(2, '0')}.${String(day.getUTCDate()).padStart(2, '0')}`;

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

  const Stats = ({ size = 76 }: { size?: number }) => (
    <View>
      <Text style={[st.big, { color: ink, fontSize: size, lineHeight: size * 1.05 }]}>
        {big}
        <Text style={{ fontSize: size * 0.34 }}> {unit}</Text>
      </Text>
      <Text style={[st.sub, { color: ink }]}>{sub}</Text>
    </View>
  );
  const Yarns = () =>
    yarns.length ? (
      <View style={st.yarns}>
        {yarns.map((k) => (
          <View key={k} style={st.yarn} accessibilityLabel={`${YARN[k].name} ${report.yarn[k]}`}>
            <YarnIcon color={k} size={20} />
            <Text style={st.yarnN}>{report.yarn[k]}</Text>
          </View>
        ))}
      </View>
    ) : null;

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <View style={s.sheetBack}>
        <View style={[s.sheet, { alignItems: 'center' }]}>
          <View style={[s.row, { justifyContent: 'space-between', alignSelf: 'stretch' }]}>
            <Text style={s.sheetTitle}>인증 카드</Text>
            <Btn small ghost label="닫기" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ alignItems: 'center', gap: 12 }} showsVerticalScrollIndicator={false}>
            {/* 찍히는 카드. 스티커는 바탕이 투명이라 체크무늬 대신 옅은 회색 위에 보여준다. */}
            <View style={kind === 'sticker' && !photo ? st.clear : undefined}>
              <View ref={card} collapsable={false} style={[st.card, { backgroundColor: kind === 'poster' ? C.accent : kind === 'sticker' ? 'transparent' : C.bg }]}>
                {kind === 'sticker' && photo ? <Image source={{ uri: photo }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : null}
                {kind === 'sticker' && photo ? <View style={st.shade} /> : null}
                <View style={st.head}>
                  <Text style={[st.brand, { color: ink }]}>TRI.BE Race</Text>
                  <Text style={[st.date, { color: ink }]}>{date}</Text>
                </View>

                {kind === 'poster' ? (
                  <>
                    <View style={st.hero}>
                      <Image source={CHAR_FULL[skin]} resizeMode="contain" style={{ width: '78%', height: '100%' }} />
                      {pet ? <Image source={PET_PORTRAIT[pet.type]} style={st.pet} /> : null}
                    </View>
                    <View style={st.foot}>
                      <Stats />
                      <Yarns />
                    </View>
                  </>
                ) : null}

                {kind === 'sticker' ? (
                  <View style={[st.foot, { flex: 1, justifyContent: 'flex-end' }]}>
                    <View style={[s.row, { alignItems: 'flex-end', gap: 10 }]}>
                      <Image source={CHAR_FULL[skin]} resizeMode="contain" style={{ width: 72, height: 110 }} />
                      <View style={{ flex: 1 }}>
                        <Stats size={62} />
                      </View>
                    </View>
                    <Yarns />
                  </View>
                ) : null}

                {kind === 'route' && w.route ? (
                  <>
                    <View style={st.map}>
                      <RouteLine route={w.route} w={W - 40} h={H * 0.5} color={C.accent} />
                    </View>
                    <View style={st.foot}>
                      <Text style={[st.label, { color: C.mute }]}>{w.label}</Text>
                      <Stats size={64} />
                      <Yarns />
                    </View>
                  </>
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
                      <Image source={CHAR_FULL[skin]} resizeMode="contain" style={{ width: 80, height: 120 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={[st.label, { color: C.mute }]}>오늘 내 기록</Text>
                        <Stats size={54} />
                        <Text style={[st.sub, { color: C.ink }]}>연속 {report.streak}일</Text>
                      </View>
                    </View>
                  </View>
                ) : null}

                {shoe && kind !== 'crew' ? (
                  <View style={[st.shoe, dark && { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                    <Image source={ROOM_IMG[shoe]} resizeMode="contain" style={{ width: 34, height: 24 }} />
                    <Text style={[st.shoeText, { color: ink }]}>{SHOES[shoe as keyof typeof SHOES]?.name}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={s.wrap}>
              {kinds.map((k) => (
                <Btn key={k.id} small ghost={kind !== k.id} label={k.name} onPress={() => setKind(k.id)} />
              ))}
            </View>
            {kind === 'sticker' ? <Btn small ghost label={photo ? '다른 사진 고르기' : '내 사진 깔기'} onPress={pick} /> : null}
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
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', backgroundColor: 'rgba(20,24,40,0.45)' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  brand: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },
  date: { fontSize: 12, fontWeight: '700', opacity: 0.85 },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  pet: { position: 'absolute', right: 14, bottom: 6, width: 72, height: 72, borderRadius: 20, borderWidth: 3, borderColor: '#FFFFFF' },
  foot: { padding: 18, gap: 8 },
  big: { fontWeight: '900', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 14, fontWeight: '800', opacity: 0.92, fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, fontWeight: '800' },
  yarns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  yarn: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(255,253,247,0.95)', borderRadius: 999, paddingLeft: 4, paddingRight: 9, paddingVertical: 2 },
  yarnN: { fontSize: 13, fontWeight: '900', color: C.ink },
  map: { marginHorizontal: 20, borderRadius: 16, backgroundColor: C.panel, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  vs: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.panel, borderRadius: 18, borderWidth: 2, borderColor: C.line, paddingVertical: 14 },
  team: { fontSize: 12, fontWeight: '800', color: C.mute },
  score: { fontSize: 40, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  vsText: { fontSize: 14, fontWeight: '900', color: C.goldDark },
  shoe: { position: 'absolute', top: 44, right: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(39,48,74,0.08)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  shoeText: { fontSize: 11, fontWeight: '800' },
});
