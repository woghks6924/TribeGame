import type { ReactNode } from 'react';
import { Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { YARN, YARN_KEYS, xpNeed } from '../game';
import type { Yarn, YarnColor } from '../game';
import { useStore } from '../state/store';
import { CHAR_PORTRAIT, ICON, UI, YARN_ICON } from './images';
import type { IconName } from './images';
import { C } from './theme';

/**
 * 공용 UI 부품. 게임 화면처럼 보이게 하는 규칙:
 *  - 버튼과 카드는 아래쪽에 짙은 띠를 둬서 두툼하게 보인다. 누르면 그 띠만큼 내려간다.
 *  - 수량은 글자 대신 아이콘 + 굵은 숫자로 보여준다.
 */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function H({ children }: { children: ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}
export function Sub({ children }: { children: ReactNode }) {
  return <Text style={s.sub}>{children}</Text>;
}

type Tone = 'blue' | 'gold' | 'green';
const TONE: Record<Tone, { face: string; edge: string; text: string }> = {
  blue: { face: C.accent, edge: C.accentDark, text: '#FFFFFF' },
  gold: { face: C.gold, edge: C.goldDark, text: '#4A3305' },
  green: { face: C.good, edge: C.goodDark, text: '#FFFFFF' },
};
const EDGE = 4;

/** 두툼한 버튼. ghost 는 덜 중요한 행동, tone 은 색(gold: 보상·구매). */
export function Btn({ label, onPress, disabled, ghost, small, tone = 'blue', icon }: { label: string; onPress: () => void; disabled?: boolean; ghost?: boolean; small?: boolean; tone?: Tone; icon?: ImageSourcePropType }) {
  const t = disabled ? { face: '#DDD5C4', edge: C.box, text: '#9A927F' } : ghost ? { face: C.panel, edge: C.shade, text: C.ink } : TONE[tone];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}>
      {({ pressed }) => (
        <View style={[s.btnEdge, { backgroundColor: t.edge, paddingBottom: pressed ? 1 : EDGE, marginTop: pressed ? EDGE - 1 : 0 }]}>
          <View pointerEvents="none" style={[s.btnFace, small && s.btnSmall, { backgroundColor: t.face }, ghost && !disabled && s.btnGhost]}>
            {icon ? <Image source={icon} style={{ width: small ? 20 : 26, height: small ? 20 : 26 }} /> : null}
            <Text style={[s.btnText, small && { fontSize: 13 }, { color: t.text }]}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}
export function Pill({ label, tone = 'mute' }: { label: string; tone?: 'good' | 'bad' | 'mute' | 'gold' }) {
  const color = tone === 'good' ? C.good : tone === 'bad' ? C.bad : tone === 'gold' ? C.goldDark : C.mute;
  return (
    <View style={[s.pill, { backgroundColor: `${color}1F` }]}>
      <Text style={[s.pillText, { color }]}>{label}</Text>
    </View>
  );
}
export function KV({ k, v }: { k: string; v: string }) {
  return (
    <View style={s.kv}>
      <Text style={s.k}>{k}</Text>
      <Text style={s.v}>{v}</Text>
    </View>
  );
}
export function Dot({ color, size = 10 }: { color: YarnColor; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: YARN[color].hex, borderWidth: color === 'white' ? 1 : 0, borderColor: C.box }} />;
}
export function Bar({ value, max, color = C.accent, height = 12 }: { value: number; max: number; color?: string; height?: number }) {
  return (
    <View style={[s.bar, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${Math.max(0, Math.min(100, (value / (max || 1)) * 100))}%`, height: '100%', backgroundColor: color, borderRadius: height / 2 }}>
        <View style={s.barShine} />
      </View>
    </View>
  );
}

export function Icon({ name, size = 28 }: { name: IconName; size?: number }) {
  return <Image source={ICON[name]} style={{ width: size, height: size }} />;
}
/** 실 아이콘 */
export function YarnIcon({ color, size = 28 }: { color: YarnColor; size?: number }) {
  return <Image source={YARN_ICON[color]} style={{ width: size, height: size }} />;
}
/** 아이콘 + 숫자. need 가 있으면 "가진 수/필요한 수"로 보여주고 모자라면 빨갛게. */
export function YarnCount({ color, n, need, size = 24 }: { color: YarnColor; n: number; need?: number; size?: number }) {
  const short = need !== undefined && n < need;
  return (
    <View style={s.count} accessibilityLabel={`${YARN[color].name} ${n}${need !== undefined ? ` / ${need}` : ''}`}>
      <YarnIcon color={color} size={size} />
      <Text style={[s.countText, short && { color: C.bad }]}>{need !== undefined ? `${n}/${need}` : n}</Text>
    </View>
  );
}
export function Cost({ cost, have }: { cost: Partial<Yarn>; have: Yarn }) {
  return (
    <View style={s.wrap}>
      {(Object.keys(cost) as YarnColor[]).map((k) => (
        <YarnCount key={k} color={k} n={have[k]} need={cost[k]} size={22} />
      ))}
    </View>
  );
}

/** 리본 제목 (assets/ui/kit 의 리본 그림 위에 글자) */
export function Ribbon({ title, width = 220 }: { title: string; width?: number }) {
  return (
    <ImageBackground source={UI.ribbon} resizeMode="contain" style={{ width, height: width / 2.82, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={s.ribbonText} numberOfLines={1}>
        {title}
      </Text>
    </ImageBackground>
  );
}

/** 동그란 아이콘 버튼. 탐험 화면 가장자리에 둔다. badge: 오른쪽 위 작은 표시. */
export function RoundBtn({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress: () => void; badge?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ alignItems: 'center', gap: 2 }}>
      {({ pressed }) => (
        <>
          <View style={[s.roundEdge, { paddingBottom: pressed ? 1 : 4, marginTop: pressed ? 3 : 0 }]}>
            <View pointerEvents="none" style={s.roundFace}>
              <Icon name={icon} size={34} />
            </View>
            {badge ? (
              <View style={s.badge}>
                <Text style={s.badgeText}>{badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={s.roundLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/** 별 아이콘 n 개. 못 채운 별은 흐리게. */
export function Stars({ n, of = 3, size = 26 }: { n: number; of?: number; size?: number }) {
  return (
    <View style={s.row} accessibilityLabel={`${of}개 중 ${n}개`}>
      {Array.from({ length: of }, (_, i) => (
        <Image key={i} source={ICON.star} style={{ width: size, height: size, opacity: i < n ? 1 : 0.22 }} />
      ))}
    </View>
  );
}
/** 하트 아이콘 n 개 (전투 기력) */
export function Hearts({ n, of = 3, size = 22 }: { n: number; of?: number; size?: number }) {
  return (
    <View style={[s.row, { gap: 2 }]} accessibilityLabel={`기력 ${n}/${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <Image key={i} source={ICON.heart} style={{ width: size, height: size, opacity: i < n ? 1 : 0.2 }} />
      ))}
    </View>
  );
}

/** 테두리 색이 있는 그림 칸. 등급 색, 잠김(흐리게) 표시에 쓴다. */
export function Frame({ source, size = 64, color = C.shade, locked, children }: { source?: ImageSourcePropType; size?: number; color?: string; locked?: boolean; children?: ReactNode }) {
  return (
    // pointerEvents none: 웹에서 그림이 누르기를 가로채지 않게 한다(누를 수 있는 칸 안에 들어갈 때).
    <View pointerEvents="none" style={{ width: size, height: size, borderRadius: size * 0.26, borderWidth: 3, borderColor: color, backgroundColor: C.cream, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {source ? <Image source={source} style={{ width: '100%', height: '100%', opacity: locked ? 0.28 : 1 }} /> : null}
      {children}
      {locked ? <Image source={ICON.lock} style={{ position: 'absolute', width: size * 0.42, height: size * 0.42, right: 2, bottom: 2 }} /> : null}
    </View>
  );
}

/** 탐험 밖의 모든 탭 위에 붙는 줄: 내 얼굴·레벨·경험치와 가진 실 */
export function StatusHeader() {
  const g = useStore((st) => st.game);
  const skin = useStore((st) => st.skin);
  return (
    <View style={s.header}>
      <View style={s.row}>
        <View style={s.face}>
          <Image source={CHAR_PORTRAIT[skin]} style={{ width: '100%', height: '100%' }} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.level}>Lv.{g.avatar.level}</Text>
            <Text style={s.streak}>연속 {g.avatar.streak}일</Text>
          </View>
          <Bar value={g.avatar.xp} max={xpNeed(g.avatar.level)} color={C.gold} height={10} />
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {YARN_KEYS.map((k) => (
          <YarnCount key={k} color={k} n={g.yarn[k]} size={20} />
        ))}
      </ScrollView>
      {g.feed ? (
        <Text style={s.feed} numberOfLines={2}>
          {g.feed}
        </Text>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 2, borderBottomWidth: 5, borderRadius: 18, padding: 14, gap: 10 },
  h: { fontSize: 17, fontWeight: '800', color: C.ink },
  sub: { fontSize: 13, color: C.mute, lineHeight: 19 },
  btnEdge: { borderRadius: 16 },
  btnFace: { borderRadius: 16, minHeight: 48, paddingHorizontal: 16, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 38, paddingHorizontal: 12, borderRadius: 14 },
  btnGhost: { borderWidth: 2, borderColor: C.shade },
  btnText: { fontWeight: '800', fontSize: 16 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '800' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  k: { fontSize: 14, color: C.ink, fontWeight: '600' },
  v: { fontSize: 14, color: C.ink, flexShrink: 1, textAlign: 'right' },
  bar: { backgroundColor: C.cream, overflow: 'hidden', borderWidth: 1, borderColor: C.shade },
  barShine: { position: 'absolute', left: 4, right: 4, top: 2, height: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.cream, borderRadius: 999, paddingLeft: 4, paddingRight: 10, paddingVertical: 3 },
  countText: { fontSize: 14, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] },
  ribbonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 17, marginBottom: 6, maxWidth: '70%' },
  roundEdge: { borderRadius: 30, backgroundColor: C.shade },
  roundFace: { width: 56, height: 56, borderRadius: 28, backgroundColor: C.panel, borderWidth: 2, borderColor: C.shade, alignItems: 'center', justifyContent: 'center' },
  roundLabel: { fontSize: 11, fontWeight: '800', color: C.ink, backgroundColor: 'rgba(255,253,247,0.85)', paddingHorizontal: 6, borderRadius: 8, overflow: 'hidden' },
  badge: { position: 'absolute', top: -4, right: -6, minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: '#FFFFFF' },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  header: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10, backgroundColor: C.panel, borderBottomWidth: 3, borderBottomColor: C.line, gap: 8 },
  face: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: C.accent, backgroundColor: C.cream },
  level: { fontWeight: '900', fontSize: 17, color: C.ink },
  streak: { fontSize: 13, fontWeight: '700', color: C.goldDark },
  feed: { fontSize: 13, color: C.mute },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sheetBack: { flex: 1, backgroundColor: 'rgba(39,48,74,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 16, gap: 12, maxHeight: '92%', borderTopWidth: 4, borderColor: C.panel },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: C.ink },
});
