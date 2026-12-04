import { ImageBackground, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, PETS, PET_RARITY, PET_TYPES, RARITY, YARN, canPay, exchangeWhite, hasPet, knitPet } from '../game';
import type { YarnColor } from '../game';
import { useStore } from '../state/store';
import { Btn, Card, Cost, Frame, H, Pill, Ribbon, StatusHeader, Sub, YarnIcon, s } from '../ui/bits';
import { PET_PORTRAIT, UI } from '../ui/images';
import { C } from '../ui/theme';
import { Gacha } from '../ui/Gacha';

const EXCHANGE: YarnColor[] = ['blue', 'green', 'pink', 'orange'];

/** 뜨개방: 모은 실로 펫을 뜨고, 흰 실을 색 실로 바꾼다. 화폐는 실뿐이다. */
export default function ShopScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const canSwap = g.yarn.white >= CONFIG.white.exchangeRate;

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <ScrollView contentContainerStyle={st.body}>
        <ImageBackground source={UI.shop} resizeMode="cover" style={st.banner} imageStyle={{ borderRadius: 19 }}>
          <Ribbon title="뜨개방" width={240} />
        </ImageBackground>

        <Gacha />

        <View>
          <H>펫 뜨기</H>
          <Sub>장소마다 다른 실이 나옵니다. 달린 곳에 따라 뜰 수 있는 펫이 달라집니다.</Sub>
        </View>
        <View style={st.grid}>
          {PET_TYPES.map((t) => {
            const p = PETS[t];
            const rarity = RARITY[PET_RARITY[t]];
            const owned = hasPet(g, t);
            return (
              <View key={t} style={[st.item, { borderColor: rarity.hex }]}>
                <View style={[st.tag, { backgroundColor: rarity.hex }]}>
                  <Text style={st.tagText}>{rarity.name}</Text>
                </View>
                <Frame source={PET_PORTRAIT[t]} size={96} color={rarity.hex} />
                <Text style={st.name}>{p.name}</Text>
                <Text style={st.ability} numberOfLines={2}>
                  {p.ability}
                </Text>
                <View style={{ minHeight: 30, justifyContent: 'center' }}>{owned ? <Pill tone="good" label="보유 중" /> : p.cost ? <Cost cost={p.cost} have={g.yarn} /> : <Pill tone="gold" label={`대항전 ${g.wins}/${CONFIG.crew.seasonPetWins}승`} />}</View>
                <View style={{ alignSelf: 'stretch' }}>
                  {owned ? <Btn small ghost label="완성" disabled onPress={() => {}} /> : p.cost ? <Btn small tone="gold" label="뜨기" disabled={!canPay(g.yarn, p.cost)} onPress={() => act((x) => knitPet(x, t))} /> : <Btn small ghost label="시즌 보상" disabled onPress={() => {}} />}
                </View>
              </View>
            );
          })}
        </View>

        <Card>
          <H>실 바꾸기</H>
          <Sub>
            흰 실 {CONFIG.white.exchangeRate}개를 색 실 1개로 바꿉니다. 금실과 은실은 달려야만 얻습니다.
          </Sub>
          <View style={st.swaps}>
            {EXCHANGE.map((k) => (
              <View key={k} style={st.swap}>
                <View style={s.row}>
                  <YarnIcon color="white" size={26} />
                  <Text style={st.arrow}>×{CONFIG.white.exchangeRate} ▶</Text>
                  <YarnIcon color={k} size={32} />
                </View>
                <Btn small label={YARN[k].name} disabled={!canSwap} onPress={() => act((x) => exchangeWhite(x, k))} />
              </View>
            ))}
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 14, gap: 14, paddingBottom: 32 },
  banner: { height: 150, borderRadius: 22, borderWidth: 3, borderBottomWidth: 6, borderColor: C.shade, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 8, backgroundColor: C.cream },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { flexBasis: '47%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: C.panel, borderWidth: 3, borderBottomWidth: 6, borderRadius: 20, padding: 12, paddingTop: 18 },
  tag: { position: 'absolute', top: -2, left: 12, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  tagText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  name: { fontSize: 17, fontWeight: '900', color: C.ink },
  ability: { fontSize: 12, color: C.mute, textAlign: 'center', minHeight: 34, lineHeight: 17 },
  swaps: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swap: { flexBasis: '47%', flexGrow: 1, gap: 6, alignItems: 'stretch', backgroundColor: C.cream, borderRadius: 14, padding: 10 },
  arrow: { fontSize: 13, fontWeight: '900', color: C.mute },
});
