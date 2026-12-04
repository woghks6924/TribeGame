import { Canvas } from '../three/fiber';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CONFIG, PETS, PET_TYPES, YARN, YARN_KEYS, activePet, canPay, exchangeWhite, hasPet, hitDamage, knitPet, levelCost, levelUpPet, setActivePet, xpNeed } from '../game';
import type { Yarn, YarnColor } from '../game';
import { useStore } from '../state/store';
import { Avatar, Floor, Lights, PetModel, Turntable } from '../three/Models';
import { Bar, Btn, Card, Dot, H, KV, Pill, StatusHeader, Sub, s } from '../ui/bits';
import { C } from '../ui/theme';
import { AVATAR_SKINS } from '../assets-spec/spec';
import { CHAR_PORTRAIT, PET_PORTRAIT } from '../ui/images';

const EXCHANGE: YarnColor[] = ['blue', 'green', 'pink', 'orange'];

export default function CharacterScreen() {
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const skin = useStore((st) => st.skin);
  const setSkin = useStore((st) => st.setSkin);
  const pet = activePet(g);

  const Cost = ({ cost }: { cost: Partial<Yarn> }) => (
    <View style={s.wrap}>
      {(Object.keys(cost) as YarnColor[]).map((k) => (
        <View key={k} style={[s.row, { gap: 4 }]}>
          <Dot color={k} />
          <Text style={{ fontSize: 13, color: g.yarn[k] < (cost[k] ?? 0) ? C.bad : C.ink }}>
            {YARN[k].name} {g.yarn[k]}/{cost[k]}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={st.screen} edges={['top']}>
      <StatusHeader />
      <ScrollView contentContainerStyle={st.body}>
        <View style={st.stage}>
          <Canvas camera={{ position: [0, 2.0, 5.6], fov: 32 }} onCreated={({ camera }) => camera.lookAt(0, 0.95, 0)}>
            <Lights />
            <Floor />
            <Turntable>
              <group position={[-0.35, 0, 0]}>
                <Avatar keyring={g.keyrings.length > 0} />
              </group>
              {pet ? (
                <group position={[0.65, 0, 0.3]} rotation={[0, -0.5, 0]}>
                  <PetModel type={pet.type} />
                </group>
              ) : null}
            </Turntable>
          </Canvas>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.skins}>
          {AVATAR_SKINS.map((k) => {
            const on = k.id === skin;
            return (
              <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${k.name} 아바타`} onPress={() => setSkin(k.id)} style={st.skin}>
                <View style={[st.face, on && st.faceOn]}>
                  <Image source={CHAR_PORTRAIT[k.id]} style={st.faceImg} />
                </View>
                <Text style={[st.skinName, on && { color: C.ink, fontWeight: '700' }]}>{k.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={st.stats}>
          <Stat k="아바타 레벨" v={`${g.avatar.level}`} />
          <Stat k="누적 거리" v={`${g.avatar.km}km`} />
          <Stat k="한 타 피해" v={`${hitDamage(g.avatar.level, pet)}`} />
          <Stat k="쌓아둔 타수" v={`${g.storedHits}`} />
        </View>
        <View style={{ gap: 6 }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={s.sub}>다음 레벨까지</Text>
            <Text style={s.sub}>
              {g.avatar.xp} / {xpNeed(g.avatar.level)}
            </Text>
          </View>
          <Bar value={g.avatar.xp} max={xpNeed(g.avatar.level)} />
        </View>

        <Card>
          <H>모은 실</H>
          <View style={s.wrap}>
            {YARN_KEYS.map((k) => (
              <View key={k} style={st.yarn}>
                <Dot color={k} />
                <Text style={{ fontSize: 13, color: C.ink }}>{YARN[k].name}</Text>
                <Text style={st.num}>{g.yarn[k]}</Text>
              </View>
            ))}
          </View>
          <Sub>흰 실 {CONFIG.white.exchangeRate}개를 색 실 1개로 바꿀 수 있습니다. 금실과 은실은 달려야만 얻습니다.</Sub>
          <View style={s.wrap}>
            {EXCHANGE.map((k) => (
              <Btn key={k} small ghost label={`${YARN[k].name}로`} disabled={g.yarn.white < CONFIG.white.exchangeRate} onPress={() => act((x) => exchangeWhite(x, k))} />
            ))}
          </View>
        </Card>

        <Card>
          <H>장비</H>
          <View>
            <KV k="크루 후드" v={`보유${g.wins ? ` · 승리 패치 ${g.wins}개` : ''}`} />
            <KV k="키링" v={g.keyrings.length ? g.keyrings.join(', ') : '없음. 주간 대항전에서 이기면 받습니다'} />
          </View>
        </Card>

        <View>
          <H>펫</H>
          <Sub>장소마다 다른 실로 뜹니다. 레벨을 올리면 한 타 피해가 1씩 늘어납니다.</Sub>
        </View>
        {g.pets.map((p, i) => (
          <Card key={p.type}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={[s.row, { gap: 10 }]}>
                <Image source={PET_PORTRAIT[p.type]} style={st.petImg} />
                <Text style={st.name}>
                  {PETS[p.type].name} Lv.{p.lv}
                </Text>
              </View>
              {g.active === i ? <Pill tone="good" label="데려가는 중" /> : <Btn small ghost label="데려가기" onPress={() => act((x) => setActivePet(x, i))} />}
            </View>
            <Sub>{PETS[p.type].ability}</Sub>
            {p.lv < CONFIG.pet.maxLevel ? (
              <>
                <Cost cost={levelCost(p)} />
                <Btn small label="레벨 올리기" disabled={!canPay(g.yarn, levelCost(p))} onPress={() => act((x) => levelUpPet(x, i))} />
              </>
            ) : (
              <Pill label="최고 레벨" />
            )}
          </Card>
        ))}
        {PET_TYPES.filter((t) => !hasPet(g, t)).map((t) => {
          const cost = PETS[t].cost;
          return (
            <Card key={t}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <View style={[s.row, { gap: 10 }]}>
                  <Image source={PET_PORTRAIT[t]} style={[st.petImg, { opacity: 0.45 }]} />
                  <Text style={st.name}>{PETS[t].name}</Text>
                </View>
                <Pill label={cost ? '아직 없음' : `시즌 ${CONFIG.crew.seasonPetWins}승 보상`} />
              </View>
              <Sub>{PETS[t].ability}</Sub>
              {cost ? (
                <>
                  <Cost cost={cost} />
                  <Btn small label="뜨기" disabled={!canPay(g.yarn, cost)} onPress={() => act((x) => knitPet(x, t))} />
                </>
              ) : null}
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <View style={st.stat}>
      <Text style={{ fontSize: 12, color: C.mute }}>{k}</Text>
      <Text style={{ fontSize: 18, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>{v}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  stage: { height: 240, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.line, backgroundColor: '#D2D8DD' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10 },
  yarn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  num: { fontSize: 13, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  name: { fontSize: 15, fontWeight: '600', color: C.ink },
  skins: { gap: 10, paddingVertical: 2 },
  skin: { alignItems: 'center', gap: 4 },
  face: { width: 64, height: 64, borderRadius: 18, overflow: 'hidden', borderWidth: 2, borderColor: C.line, backgroundColor: C.panel },
  faceOn: { borderWidth: 3, borderColor: C.accent, transform: [{ scale: 1.06 }] },
  faceImg: { width: '100%', height: '100%' },
  skinName: { fontSize: 12, color: C.mute },
  petImg: { width: 44, height: 44, borderRadius: 12 },
});
