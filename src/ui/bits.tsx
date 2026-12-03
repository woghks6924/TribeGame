import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { YARN } from '../game';
import type { YarnColor } from '../game';
import { useStore } from '../state/store';
import { C } from './theme';

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function H({ children }: { children: ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}
export function Sub({ children }: { children: ReactNode }) {
  return <Text style={s.sub}>{children}</Text>;
}
export function Btn({ label, onPress, disabled, ghost, small }: { label: string; onPress: () => void; disabled?: boolean; ghost?: boolean; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[s.btn, small && s.btnSmall, ghost && s.btnGhost, disabled && (ghost ? s.btnGhostOff : s.btnOff)]}>
      <Text style={[s.btnText, small && { fontSize: 13 }, ghost && { color: disabled ? C.box : C.ink }]}>{label}</Text>
    </Pressable>
  );
}
export function Pill({ label, tone = 'mute' }: { label: string; tone?: 'good' | 'bad' | 'mute' }) {
  const color = tone === 'good' ? C.good : tone === 'bad' ? C.bad : C.mute;
  return <Text style={[s.pill, { color, borderColor: color }]}>{label}</Text>;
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
export function Bar({ value, max, color = C.accent }: { value: number; max: number; color?: string }) {
  return (
    <View style={s.bar}>
      <View style={{ width: `${Math.max(0, Math.min(100, (value / (max || 1)) * 100))}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}

/** 모든 탭 위에 붙는 상태 줄 */
export function StatusHeader() {
  const g = useStore((st) => st.game);
  const rain = useStore((st) => st.world().rain);
  return (
    <View style={s.header}>
      <View style={s.hrow}>
        <Text style={s.brand}>
          TRI.BE Race <Text style={s.brandSub}>그레이박스 v0</Text>
        </Text>
        <Text style={s.status}>
          {rain ? '비' : '맑음'} · 연속 {g.avatar.streak}일 · Lv.{g.avatar.level}
        </Text>
      </View>
      <Text style={s.feed} numberOfLines={2}>
        {g.feed}
      </Text>
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.panel, borderColor: C.line, borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  h: { fontSize: 15, fontWeight: '700', color: C.ink },
  sub: { fontSize: 13, color: C.mute, lineHeight: 19 },
  btn: { backgroundColor: C.accent, borderRadius: 8, minHeight: 46, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 36, paddingHorizontal: 10 },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.ink },
  btnOff: { backgroundColor: C.box },
  btnGhostOff: { borderColor: C.box },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  pill: { fontSize: 11, fontWeight: '600', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: C.line },
  k: { fontSize: 14, color: C.ink },
  v: { fontSize: 14, color: C.ink, flexShrink: 1, textAlign: 'right' },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8, backgroundColor: C.panel, borderBottomWidth: 1, borderBottomColor: C.line, gap: 4 },
  hrow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  brand: { fontWeight: '700', fontSize: 15, color: C.ink },
  brandSub: { fontWeight: '500', color: C.mute, fontSize: 13 },
  status: { fontSize: 13, color: C.mute },
  feed: { fontSize: 13, color: C.mute, minHeight: 18 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sheetBack: { flex: 1, backgroundColor: 'rgba(30,35,40,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.panel, borderTopLeftRadius: 14, borderTopRightRadius: 14, padding: 16, gap: 12, maxHeight: '92%' },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: C.ink },
});
