import { useState } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { FURNITURE, GACHA, RARITY, SHOES, drawGacha, gachaFree } from '../game';
import type { GachaResult } from '../game';
import { useStore } from '../state/store';
import { Btn, Card, Frame, H, Pill, Ribbon, Sub, s } from './bits';
import { ICON, ROOM_IMG } from './images';
import { C } from './theme';

/** 매일 뽑기. 하루 한 번 무료, 그 밖에는 뽑기권. 방 가구와 신발이 나온다. 확률은 그대로 적어 둔다. */
export function Gacha() {
  const g = useStore((x) => x.game);
  const act = useStore((x) => x.act);
  const [res, setRes] = useState<GachaResult | null>(null);
  const free = gachaFree(g);
  const can = free || g.tickets > 0;
  const total = Object.keys(FURNITURE).length + Object.keys(SHOES).length;
  const have = g.room.owned.length + g.shoes.owned.length;
  const draw = () => {
    const d = drawGacha(g, Math.random);
    if (!d.result) return;
    act(() => d.state);
    setRes(d.result);
  };
  const name = res ? (res.kind === 'shoe' ? SHOES[res.id as keyof typeof SHOES].name : FURNITURE[res.id as keyof typeof FURNITURE].name) : '';
  const R = GACHA.rates;

  return (
    <Card style={{ borderColor: C.gold }}>
      <View style={[s.row, { gap: 12 }]}>
        <Image source={ICON.gift} style={{ width: 76, height: 76 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <H>매일 뽑기</H>
            <Pill tone="gold" label={`뽑기권 ${g.tickets}`} />
          </View>
          <Sub>
            방 가구와 신발이 나옵니다. 모은 것 {have}/{total}
          </Sub>
        </View>
      </View>
      <Btn tone="gold" label={free ? '오늘의 무료 뽑기' : g.tickets > 0 ? '뽑기 (뽑기권 1장)' : '뽑기권이 없습니다'} disabled={!can} onPress={draw} />
      <Text style={st.odds}>
        확률: 일반 {R.common * 100}% · 희귀 {R.rare * 100}% · 영웅 {R.epic * 100}% · 전설 {R.legend * 100}% ({GACHA.pity}번 안에 전설 1개 보장). 이미 가진 것은 실밥으로 바뀝니다. 뽑기권은 오늘의 상자(별 3개), 무한 달리기 최고 기록, 대항전 승리로 받습니다.
      </Text>

      <Modal transparent animationType="fade" visible={res !== null} onRequestClose={() => setRes(null)}>
        <View style={st.back}>
          {res ? (
            <View style={[st.card, { borderColor: RARITY[res.rarity].hex }]}>
              <Ribbon title={RARITY[res.rarity].name} />
              <Frame source={ROOM_IMG[res.id]} size={170} color={RARITY[res.rarity].hex} />
              <Text style={st.name}>{name}</Text>
              <Sub>{res.dup ? `이미 가진 것이라 실밥 ${res.lint}개로 바뀌었습니다.` : res.kind === 'shoe' ? '신발장에 들어갔습니다. 캐릭터 탭에서 신을 수 있습니다.' : '캐릭터 탭의 방 꾸미기에서 놓을 수 있습니다.'}</Sub>
              <View style={[s.row, { alignSelf: 'stretch' }]}>
                <View style={{ flex: 1 }}>
                  <Btn ghost label="닫기" onPress={() => setRes(null)} />
                </View>
                {g.tickets > 0 ? (
                  <View style={{ flex: 1 }}>
                    <Btn tone="gold" label="한 번 더" onPress={draw} />
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </Card>
  );
}

const st = StyleSheet.create({
  odds: { fontSize: 11, color: C.mute, lineHeight: 16 },
  back: { flex: 1, backgroundColor: 'rgba(39,48,74,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 12, backgroundColor: C.panel, borderRadius: 26, borderWidth: 5, borderBottomWidth: 9, padding: 20 },
  name: { fontSize: 22, fontWeight: '900', color: C.ink },
});
