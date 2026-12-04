import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVATAR_SKINS } from '../assets-spec/spec';
import { CONFIG, PETS, PET_RARITY, RARITY, THEMES, activePet, canPay, hitDamage, levelCost, levelUpPet, setActivePet } from '../game';
import type { ThemeId } from '../game';
import { useStore } from '../state/store';
import { Avatar, Lights, PetModel, Shadow, Turntable } from '../three/Models';
import { Stage } from '../ui/Stage';
import { Btn, Card, Cost, Frame, H, Icon, Pill, Ribbon, StatusHeader, Sub, s } from '../ui/bits';
import { CHAR_PORTRAIT, EQUIP_ICON, KEYRING_ICON, PET_PORTRAIT, UI } from '../ui/images';
import type { IconName } from '../ui/images';
import { C } from '../ui/theme';

const KEYRING_THEME = Object.fromEntries((Object.keys(THEMES) as ThemeId[]).map((id) => [THEMES[id].keyring, id])) as Record<string, ThemeId>;

export default function CharacterScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const skin = useStore((st) => st.skin);
  const setSkin = useStore((st) => st.setSkin);
  const pet = activePet(g);
  const skinName = AVATAR_SKINS.find((k) => k.id === skin)?.name ?? '';

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <ScrollView contentContainerStyle={st.body}>
        <Stage
          image={UI.showcase}
          height={400}
          eye={[0, 1.7, 6.2]}
          look={1.35}
          overlay={
            <View style={st.over} pointerEvents="none">
              <Ribbon title={`${skinName} 러너`} />
              <View style={st.power}>
                <Icon name="fist" size={26} />
                <Text style={st.powerText}>한 타 {hitDamage(g.avatar.level, pet)}</Text>
              </View>
            </View>
          }>
          <Lights />
          <Turntable>
            <Shadow />
            <Avatar keyring={g.keyrings.length > 0} />
            {pet ? (
              <group position={[1.0, 0, 0.35]} rotation={[0, -0.5, 0]}>
                <Shadow r={0.4} />
                <PetModel type={pet.type} />
              </group>
            ) : null}
          </Turntable>
        </Stage>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.skins}>
          {AVATAR_SKINS.map((k) => {
            const on = k.id === skin;
            return (
              <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${k.name} 아바타`} onPress={() => setSkin(k.id)} style={st.skin}>
                <View style={on ? st.skinOn : undefined}>
                  <Frame source={CHAR_PORTRAIT[k.id]} size={66} color={on ? C.accent : C.shade} />
                </View>
                <Text style={[st.skinName, on && { color: C.accent }]}>{k.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={st.stats}>
          <Stat icon="map" k="누적 거리" v={`${g.avatar.km}km`} />
          <Stat icon="knit" k="쌓아둔 타수" v={`${g.storedHits}`} />
          <Stat icon="trophy" k="대항전" v={`${g.wins}승 ${g.losses}패`} />
        </View>

        <Card>
          <H>장비</H>
          <View style={st.slots}>
            <View style={st.slot}>
              <Frame source={EQUIP_ICON.hoodie} size={64} color={C.accent} />
              <Text style={st.slotName}>크루 후드</Text>
              <Text style={st.slotSub}>{g.wins ? `승리 패치 ${g.wins}` : '기본'}</Text>
            </View>
            {g.keyrings.length ? (
              [...new Set(g.keyrings)].map((name) => (
                <View key={name} style={st.slot}>
                  <Frame source={KEYRING_ICON[KEYRING_THEME[name] ?? 'dist']} size={64} color={C.gold} />
                  <Text style={st.slotName}>{name}</Text>
                  <Text style={st.slotSub}>{g.keyrings.filter((x) => x === name).length}개</Text>
                </View>
              ))
            ) : (
              <View style={st.slot}>
                <Frame source={KEYRING_ICON.dist} size={64} locked />
                <Text style={st.slotName}>키링</Text>
                <Text style={st.slotSub}>대항전 승리 보상</Text>
              </View>
            )}
            {(
              [
                ['shoes', '러닝화'],
                ['headband', '헤어밴드'],
                ['backpack', '배낭'],
              ] as const
            ).map(([k, name]) => (
              <View key={k} style={st.slot}>
                <Frame source={EQUIP_ICON[k]} size={64} locked />
                <Text style={st.slotName}>{name}</Text>
                <Text style={st.slotSub}>곧 추가</Text>
              </View>
            ))}
          </View>
        </Card>

        <H>내 펫</H>
        {g.pets.length === 0 ? (
          <Card>
            <View style={[s.row, { gap: 12 }]}>
              <Icon name="shop" size={48} />
              <View style={{ flex: 1 }}>
                <Text style={st.name}>아직 펫이 없습니다</Text>
                <Sub>뜨개방 탭에서 모은 실로 첫 펫을 뜹니다.</Sub>
              </View>
            </View>
          </Card>
        ) : null}
        {g.pets.map((p, i) => {
          const rarity = RARITY[PET_RARITY[p.type]];
          const max = p.lv >= CONFIG.pet.maxLevel;
          return (
            <Card key={p.type} style={g.active === i ? { borderColor: C.accent } : undefined}>
              <View style={[s.row, { gap: 12, alignItems: 'flex-start' }]}>
                <Frame source={PET_PORTRAIT[p.type]} size={76} color={rarity.hex} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={[s.row, { justifyContent: 'space-between' }]}>
                    <Text style={st.name}>{PETS[p.type].name}</Text>
                    <Text style={[st.rarity, { color: rarity.hex }]}>{rarity.name}</Text>
                  </View>
                  <View style={s.row}>
                    {Array.from({ length: CONFIG.pet.maxLevel }, (_, n) => (
                      <View key={n} style={[st.pip, n < p.lv && { backgroundColor: C.gold, borderColor: C.goldDark }]} />
                    ))}
                    <Text style={st.lv}>Lv.{p.lv}</Text>
                  </View>
                  <Sub>{PETS[p.type].ability}</Sub>
                </View>
              </View>
              {max ? null : <Cost cost={levelCost(p)} have={g.yarn} />}
              <View style={s.row}>
                <View style={{ flex: 1 }}>{g.active === i ? <Btn small tone="green" label="데려가는 중" onPress={() => act((x) => setActivePet(x, -1))} /> : <Btn small ghost label="데려가기" onPress={() => act((x) => setActivePet(x, i))} />}</View>
                <View style={{ flex: 1 }}>{max ? <Pill tone="gold" label="최고 레벨" /> : <Btn small tone="gold" label="레벨 올리기" disabled={!canPay(g.yarn, levelCost(p))} onPress={() => act((x) => levelUpPet(x, i))} />}</View>
              </View>
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icon, k, v }: { icon: IconName; k: string; v: string }) {
  return (
    <View style={st.stat}>
      <Icon name={icon} size={30} />
      <Text style={st.statV}>{v}</Text>
      <Text style={st.statK}>{k}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 14, gap: 14, paddingBottom: 32 },
  over: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 12 },
  power: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginLeft: 12, backgroundColor: 'rgba(255,253,247,0.92)', borderRadius: 999, paddingLeft: 6, paddingRight: 14, paddingVertical: 4, borderWidth: 2, borderColor: C.shade },
  powerText: { fontSize: 15, fontWeight: '900', color: C.ink },
  skins: { gap: 10, paddingVertical: 4, paddingHorizontal: 2 },
  skin: { alignItems: 'center', gap: 4 },
  skinOn: { transform: [{ scale: 1.08 }] },
  skinName: { fontSize: 12, fontWeight: '800', color: C.mute },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: C.panel, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line, borderRadius: 16, paddingVertical: 10 },
  statV: { fontSize: 18, fontWeight: '900', color: C.ink, fontVariant: ['tabular-nums'] },
  statK: { fontSize: 12, fontWeight: '700', color: C.mute },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  slot: { alignItems: 'center', gap: 2, width: 84 },
  slotName: { fontSize: 12, fontWeight: '800', color: C.ink, textAlign: 'center' },
  slotSub: { fontSize: 11, color: C.mute, textAlign: 'center' },
  name: { fontSize: 17, fontWeight: '900', color: C.ink },
  rarity: { fontSize: 12, fontWeight: '900' },
  pip: { width: 16, height: 10, borderRadius: 5, backgroundColor: C.cream, borderWidth: 1, borderColor: C.shade },
  lv: { fontSize: 12, fontWeight: '800', color: C.mute },
});
