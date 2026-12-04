import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVATAR_SKINS } from '../assets-spec/spec';
import { PETS, canPay, hasPet, knitPet } from '../game';
import { useStore } from '../state/store';
import { Btn, Cost, Frame, Icon, Ribbon } from './bits';
import type { IconName } from './images';
import { CHAR_PORTRAIT, PET_PORTRAIT, UI } from './images';
import { C } from './theme';

/**
 * 처음 켰을 때 3분 안내: 캐릭터 고르기 → 첫 펫 뜨기 → 이 게임에서 하는 일.
 * 끝내면 저장소의 introDone 이 켜지고 다시 뜨지 않는다(메뉴의 처음부터 다시로 되돌릴 수 있다).
 */
const HOW: { icon: IconName; title: string; body: string }[] = [
  { icon: 'map', title: '달리면 실이 쌓입니다', body: '달린 기록을 가져오면 길 위의 실을 줍고 경험치와 번개를 받습니다. 한강은 파란 실, 남산은 초록 실처럼 장소마다 색이 다릅니다.' },
  { icon: 'shop', title: '실로 펫을 뜹니다', body: '뜨개방에서 모은 실로 펫을 뜨고 키웁니다. 펫마다 줍는 능력이 다릅니다.' },
  { icon: 'chest', title: '쉼터와 매일 퀘스트', body: '지도 위 쉼터에 들르고, 퀘스트 2개를 하면 오늘의 상자가 열립니다.' },
  { icon: 'bolt', title: '번개로 미니게임', body: '러닝 1km 에 번개 1개. 무한 달리기로 실밥을 모읍니다.' },
  { icon: 'flag', title: '크루와 주간 대항전', body: '주마다 주제가 바뀌는 대항전에서 이기면 키링과 금실을 받습니다.' },
];

export function Intro() {
  const done = useStore((st) => st.introDone);
  const finish = useStore((st) => st.finishIntro);
  const skin = useStore((st) => st.skin);
  const setSkin = useStore((st) => st.setSkin);
  const g = useStore((st) => st.game);
  const act = useStore((st) => st.act);
  const [step, setStep] = useState(0);
  if (done) return null;
  const shiba = PETS.shiba;

  return (
    <Modal visible animationType="fade">
      <SafeAreaView style={st.screen}>
        <View style={st.dots}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[st.dot, i === step && st.dotOn]} />
          ))}
        </View>

        {step === 0 ? (
          <ScrollView contentContainerStyle={st.body}>
            <Ribbon title="TRI.BE Race" width={260} />
            <Text style={st.title}>함께 달릴 캐릭터를 고릅니다</Text>
            <Text style={st.sub}>모양만 다르고 능력은 같습니다. 나중에 캐릭터 탭에서 바꿀 수 있습니다.</Text>
            <View style={st.grid}>
              {AVATAR_SKINS.map((k) => {
                const on = k.id === skin;
                return (
                  <Pressable key={k.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${k.name} 아바타`} onPress={() => setSkin(k.id)} style={st.pick}>
                    <View style={on ? { transform: [{ scale: 1.08 }] } : undefined}>
                      <Frame source={CHAR_PORTRAIT[k.id]} size={92} color={on ? C.accent : C.shade} />
                    </View>
                    <Text style={[st.pickName, on && { color: C.accent }]}>{k.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={st.next}>
              <Btn label="이 캐릭터로" onPress={() => setStep(1)} />
            </View>
          </ScrollView>
        ) : null}

        {step === 1 ? (
          <ScrollView contentContainerStyle={st.body}>
            <Image source={UI.shop} style={st.banner} />
            <Text style={st.title}>첫 펫을 떠 봅니다</Text>
            <Text style={st.sub}>시작 선물로 받은 주황 실과 분홍 실이면 시바를 뜰 수 있습니다.</Text>
            <Frame source={PET_PORTRAIT.shiba} size={150} color={C.gold} />
            <Text style={st.petName}>{shiba.name}</Text>
            <Text style={st.sub}>{shiba.ability}</Text>
            {shiba.cost ? <Cost cost={shiba.cost} have={g.yarn} /> : null}
            <View style={st.next}>
              {hasPet(g, 'shiba') ? (
                <Btn tone="green" label="완성. 다음으로" onPress={() => setStep(2)} />
              ) : (
                <Btn tone="gold" label="시바 뜨기" disabled={!shiba.cost || !canPay(g.yarn, shiba.cost)} onPress={() => act((x) => knitPet(x, 'shiba'))} />
              )}
              <Btn ghost small label="나중에 뜨기" onPress={() => setStep(2)} />
            </View>
          </ScrollView>
        ) : null}

        {step === 2 ? (
          <ScrollView contentContainerStyle={st.body}>
            <Text style={st.title}>이 게임에서 하는 일</Text>
            {HOW.map((h) => (
              <View key={h.title} style={st.how}>
                <Icon name={h.icon} size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={st.howTitle}>{h.title}</Text>
                  <Text style={st.howBody}>{h.body}</Text>
                </View>
              </View>
            ))}
            <View style={st.next}>
              <Btn tone="gold" label="시작합니다" onPress={finish} />
            </View>
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', paddingTop: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.shade },
  dotOn: { width: 24, backgroundColor: C.accent },
  body: { padding: 20, gap: 14, alignItems: 'center', paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center' },
  sub: { fontSize: 14, color: C.mute, textAlign: 'center', lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center', marginTop: 6 },
  pick: { alignItems: 'center', gap: 4, width: 100 },
  pickName: { fontSize: 13, fontWeight: '800', color: C.mute },
  next: { alignSelf: 'stretch', gap: 10, marginTop: 8 },
  banner: { width: '100%', height: 140, borderRadius: 20 },
  petName: { fontSize: 20, fontWeight: '900', color: C.ink },
  how: { flexDirection: 'row', gap: 12, alignItems: 'center', alignSelf: 'stretch', backgroundColor: C.panel, borderRadius: 18, borderWidth: 2, borderBottomWidth: 5, borderColor: C.line, padding: 12 },
  howTitle: { fontSize: 16, fontWeight: '900', color: C.ink },
  howBody: { fontSize: 13, color: C.mute, lineHeight: 19 },
});
