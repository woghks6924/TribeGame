import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, PETS, PET_RARITY, PET_TYPES, RARITY, THEMES, YARN, YARN_KEYS, hasPet } from '../game';
import type { MonsterKind, ThemeId } from '../game';
import { useStore } from '../state/store';
import { Bar, Card, Frame, H, Icon, StatusHeader, Sub, YarnIcon, s } from '../ui/bits';
import { KEYRING_ICON, MONSTER_PORTRAIT, PET_PORTRAIT } from '../ui/images';
import { C } from '../ui/theme';

const THEME_IDS = Object.keys(THEMES) as ThemeId[];
const MONSTER_KINDS: MonsterKind[] = ['larva', 'slime', 'mushroom', 'trash', 'thief'];

/** 도감: 지금까지 얻은 것. 못 얻은 것은 흐리게 보이고, 어디서 얻는지만 알려준다. */
export default function DexScreen() {
  const g = useStore((st) => st.game);
  const pets = PET_TYPES.filter((t) => hasPet(g, t)).length;
  const kinds = g.dex.kinds ?? [];
  const monsters = MONSTER_KINDS.filter((k) => kinds.includes(k)).length;
  const rings = THEME_IDS.filter((id) => g.keyrings.includes(THEMES[id].keyring)).length;
  const got = pets + monsters + g.dex.yarn.length + rings;
  const total = PET_TYPES.length + MONSTER_KINDS.length + YARN_KEYS.length + THEME_IDS.length;

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <ScrollView contentContainerStyle={st.body}>
        <Card>
          <View style={[s.row, { gap: 12 }]}>
            <Icon name="trophy" size={52} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <H>수집률</H>
                <Text style={st.pct}>{Math.round((got / total) * 100)}%</Text>
              </View>
              <Bar value={got} max={total} color={C.gold} height={14} />
              <Sub>
                {total}개 중 {got}개를 모았습니다.
              </Sub>
            </View>
          </View>
        </Card>

        <Section title="펫" count={`${pets}/${PET_TYPES.length}`}>
          {PET_TYPES.map((t) => {
            const own = hasPet(g, t);
            return <Entry key={t} frame={<Frame source={PET_PORTRAIT[t]} size={84} color={own ? RARITY[PET_RARITY[t]].hex : C.shade} locked={!own} />} name={PETS[t].name} sub={own ? RARITY[PET_RARITY[t]].name : PETS[t].cost ? `${YARN[PETS[t].main].where}의 실` : '대항전 시즌 보상'} />;
          })}
        </Section>

        <Section title="몬스터" count={`${monsters}/${MONSTER_KINDS.length}`}>
          {MONSTER_KINDS.map((k) => {
            const seen = kinds.includes(k);
            const info = k === 'thief' ? { name: '실타래 도둑', where: '히든. 3일만 머뭅니다' } : { name: CONFIG.monsters[k].name, where: CONFIG.monsters[k].where };
            const color = k === 'thief' ? C.bad : k === 'larva' ? C.ink : CONFIG.monsters[k].tint;
            return <Entry key={k} frame={<Frame source={k === 'thief' ? MONSTER_PORTRAIT.hidden : MONSTER_PORTRAIT.bug} size={84} color={seen ? color : C.shade} locked={!seen} />} name={info.name} sub={seen ? '잡아 봤습니다' : info.where} />;
          })}
        </Section>

        <Section title="실" count={`${g.dex.yarn.length}/${YARN_KEYS.length}`}>
          {YARN_KEYS.map((k) => {
            const seen = g.dex.yarn.includes(k);
            return (
              <Entry
                key={k}
                frame={
                  <Frame size={84} color={seen ? YARN[k].hex === '#FFFFFF' ? C.box : YARN[k].hex : C.shade} locked={!seen}>
                    <View style={{ opacity: seen ? 1 : 0.25 }}>
                      <YarnIcon color={k} size={62} />
                    </View>
                  </Frame>
                }
                name={YARN[k].name}
                sub={YARN[k].where}
              />
            );
          })}
        </Section>

        <Section title="키링" count={`${rings}/${THEME_IDS.length}`}>
          {THEME_IDS.map((id) => {
            const n = g.keyrings.filter((x) => x === THEMES[id].keyring).length;
            return <Entry key={id} frame={<Frame source={KEYRING_ICON[id]} size={84} color={n ? C.gold : C.shade} locked={!n} />} name={THEMES[id].keyring} sub={n ? `${n}개` : `'${THEMES[id].name}' 주간 승리`} />;
          })}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, count, children }: { title: string; count: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <H>{title}</H>
        <Text style={st.count}>{count}</Text>
      </View>
      <View style={st.grid}>{children}</View>
    </View>
  );
}
function Entry({ frame, name, sub }: { frame: ReactNode; name: string; sub: string }) {
  return (
    <View style={st.entry}>
      {frame}
      <Text style={st.name}>{name}</Text>
      <Text style={st.sub} numberOfLines={2}>
        {sub}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 14, gap: 16, paddingBottom: 32 },
  pct: { fontSize: 22, fontWeight: '900', color: C.goldDark, fontVariant: ['tabular-nums'] },
  count: { fontSize: 14, fontWeight: '900', color: C.mute, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  entry: { width: 100, alignItems: 'center', gap: 2 },
  name: { fontSize: 13, fontWeight: '900', color: C.ink, textAlign: 'center' },
  sub: { fontSize: 11, color: C.mute, textAlign: 'center', lineHeight: 15 },
});
