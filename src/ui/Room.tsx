import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FURNITURE, RARITY, ROOM_SPOTS, SHOES, THEMES, activePet, placeFurniture, wearShoe } from '../game';
import type { RoomSpot, ThemeId } from '../game';
import { useStore } from '../state/store';
import { Canvas } from '../three/fiber';
import { Avatar, Lights, PetModel, Shadow } from '../three/Models';
import { Btn, Frame, H, Ribbon, Sub, s } from './bits';
import { KEYRING_ICON, ROOM_IMG, UI } from './images';
import { C } from './theme';

/**
 * 내 방. 방 그림(assets/room/room.png) 위에 가구 그림을 정해진 자리에 얹고, 그 위에 3D 캐릭터가 선다.
 * 자리는 방 그림 기준 퍼센트다: cx(가운데), by(바닥선), w(폭). 뒤쪽 것부터 그려서 앞쪽이 가린다.
 */
const ROOM_RATIO = 1100 / 943;
type Place = { cx: number; by: number; w: number; front?: boolean };
const SPOT: Record<RoomSpot, Place> = {
  rug: { cx: 50, by: 93, w: 40 },
  wall: { cx: 62, by: 40, w: 20 },
  wall2: { cx: 84, by: 43, w: 16 },
  light: { cx: 47, by: 67, w: 12 },
  desk: { cx: 25, by: 82, w: 27 },
  bed: { cx: 72, by: 80, w: 40 },
  plant: { cx: 13, by: 86, w: 11, front: true },
};
const SHOERACK: Place = { cx: 82, by: 88, w: 19, front: true };
const TROPHY: Place = { cx: 26, by: 20, w: 20 };
const KEYRING_THEME = Object.fromEntries((Object.keys(THEMES) as ThemeId[]).map((id) => [THEMES[id].keyring, id])) as Record<string, ThemeId>;

function Piece({ id, at, onPress, glow }: { id: string; at: Place; onPress?: () => void; glow?: boolean }) {
  const src = ROOM_IMG[id];
  if (!src) return null;
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={{ position: 'absolute', left: `${at.cx - at.w / 2}%`, bottom: `${100 - at.by}%`, width: `${at.w}%`, aspectRatio: 1, justifyContent: 'flex-end' }}>
      <View pointerEvents="none" style={[{ width: '100%', height: '100%' }, glow && st.glow]}>
        <Image source={src} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>
    </Pressable>
  );
}

export function Room({ title }: { title: string }) {
  const g = useStore((x) => x.game);
  const act = useStore((x) => x.act);
  const [edit, setEdit] = useState(false);
  const [spot, setSpot] = useState<RoomSpot | null>(null);
  const pet = activePet(g);
  const placed = g.room.placed;
  const back = ROOM_SPOTS.filter((x) => !SPOT[x.spot].front);
  const front = ROOM_SPOTS.filter((x) => SPOT[x.spot].front);
  const rings = [...new Set(g.keyrings)].slice(0, 3);
  const draw = (list: typeof ROOM_SPOTS) =>
    list.map(({ spot: sp }) => {
      const id = placed[sp];
      if (id) return <Piece key={sp} id={id} at={SPOT[sp]} onPress={edit ? () => setSpot(sp) : undefined} glow={edit} />;
      // 꾸미기 중에는 빈 자리를 점선 칸으로 보여준다
      return edit ? (
        <Pressable key={sp} onPress={() => setSpot(sp)} style={[st.empty, { left: `${SPOT[sp].cx - SPOT[sp].w / 2}%`, bottom: `${100 - SPOT[sp].by}%`, width: `${SPOT[sp].w}%`, aspectRatio: 1.4 }]}>
          <Text style={st.plus}>+</Text>
        </Pressable>
      ) : null;
    });
  const options = spot ? g.room.owned.filter((id) => FURNITURE[id as keyof typeof FURNITURE]?.slot === ROOM_SPOTS.find((x) => x.spot === spot)?.slot) : [];

  return (
    <View style={st.stage}>
      <Image source={UI.soft} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View style={st.room}>
        <Image source={ROOM_IMG.room} resizeMode="contain" style={StyleSheet.absoluteFill} />
        {rings.length ? (
          <>
            <Piece id="room_trophy" at={TROPHY} />
            {rings.map((name, i) => (
              <Image key={name} source={KEYRING_ICON[KEYRING_THEME[name] ?? 'dist']} style={{ position: 'absolute', left: `${TROPHY.cx - 8 + i * 6}%`, bottom: `${100 - TROPHY.by + 9}%`, width: '6%', aspectRatio: 1 }} />
            ))}
          </>
        ) : null}
        {draw(back)}
        {/* 3D 캐릭터: 방 한가운데 앞쪽에 선다. 꾸미는 동안에는 가구를 누를 수 있게 치운다. */}
        {edit ? null : (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Canvas camera={{ position: [0, 2.5, 8.3], fov: 32 }} onCreated={({ camera }) => camera.lookAt(0, 1.75, 0)}>
              <Lights />
              <group position={[-0.45, 0, 0]} rotation={[0, 0.25, 0]}>
                <Shadow />
                {/* idle 동작은 몸을 숙이고 고개를 돌려 뒷모습처럼 보인다. 방에서는 똑바로 선 자세로 멈춰 세운다. */}
                <Avatar keyring={g.keyrings.length > 0} motion="win" still />
              </group>
              {pet ? (
                <group position={[0.75, 0, 0.5]} rotation={[0, -0.4, 0]}>
                  <Shadow r={0.4} />
                  <PetModel type={pet.type} />
                </group>
              ) : null}
            </Canvas>
          </View>
        )}
        <Piece id="room_shoerack" at={SHOERACK} />
        {g.shoes.owned.slice(0, 4).map((id, i) => (
          <Image key={id} source={ROOM_IMG[id]} resizeMode="contain" style={{ position: 'absolute', left: `${SHOERACK.cx - 8 + (i % 2) * 8}%`, bottom: `${100 - SHOERACK.by + 4 + Math.floor(i / 2) * 5.5}%`, width: '8%', aspectRatio: 1.6 }} />
        ))}
        {draw(front)}
      </View>
      <View style={st.top} pointerEvents="none">
        <Ribbon title={title} width={200} />
      </View>
      <View style={st.editBtn}>
        <Btn small ghost={!edit} tone="green" label={edit ? '꾸미기 끝' : '방 꾸미기'} onPress={() => setEdit(!edit)} />
      </View>

      <Modal transparent animationType="slide" visible={spot !== null} onRequestClose={() => setSpot(null)}>
        <View style={s.sheetBack}>
          <View style={s.sheet}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.sheetTitle}>{ROOM_SPOTS.find((x) => x.spot === spot)?.name}</Text>
              <Btn small ghost label="닫기" onPress={() => setSpot(null)} />
            </View>
            {options.length === 0 ? <Sub>이 자리에 놓을 가구가 아직 없습니다. 뜨개방의 매일 뽑기에서 나옵니다.</Sub> : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
              {options.map((id) => {
                const f = FURNITURE[id as keyof typeof FURNITURE];
                const on = spot !== null && placed[spot] === id;
                return (
                  <Pressable key={id} accessibilityRole="button" accessibilityLabel={f.name} onPress={() => spot && act((x) => placeFurniture(x, spot, id))} style={{ alignItems: 'center', gap: 4, width: 96 }}>
                    <Frame source={ROOM_IMG[id]} size={88} color={on ? C.accent : RARITY[f.rarity].hex} />
                    <Text style={[st.itemName, on && { color: C.accent }]}>{f.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {spot && placed[spot] ? <Btn small ghost label="이 자리 비우기" onPress={() => act((x) => placeFurniture(x, spot, null))} /> : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** 신발장: 가진 신발을 보고 신을 것을 고른다. 못 가진 것은 잠겨 보인다. */
export function ShoeRack() {
  const g = useStore((x) => x.game);
  const act = useStore((x) => x.act);
  const ids = Object.keys(SHOES) as (keyof typeof SHOES)[];
  return (
    <View style={{ gap: 8 }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <H>신발장</H>
        <Text style={st.count}>
          {g.shoes.owned.length}/{ids.length}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
        {ids.map((id) => {
          const own = g.shoes.owned.includes(id);
          const on = g.shoes.wearing === id;
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={SHOES[id].name} disabled={!own} onPress={() => act((x) => wearShoe(x, on ? null : id))} style={{ alignItems: 'center', gap: 3, width: 92 }}>
              <Frame source={ROOM_IMG[id]} size={84} color={on ? C.accent : own ? RARITY[SHOES[id].rarity].hex : C.shade} locked={!own} />
              <Text style={[st.itemName, on && { color: C.accent }]}>{SHOES[id].name}</Text>
              <Text style={st.itemSub}>{on ? '신는 중' : own ? RARITY[SHOES[id].rarity].name : '뽑기'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  stage: { borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderBottomWidth: 6, borderColor: C.shade, backgroundColor: C.cream, paddingTop: 44, paddingBottom: 10, paddingHorizontal: 8 },
  room: { width: '100%', aspectRatio: ROOM_RATIO },
  top: { position: 'absolute', top: 6, left: 0, right: 0, alignItems: 'center' },
  editBtn: { position: 'absolute', right: 10, bottom: 10, width: 104 },
  glow: { backgroundColor: 'rgba(47,82,217,0.12)', borderRadius: 12 },
  empty: { position: 'absolute', borderWidth: 2, borderStyle: 'dashed', borderColor: C.accent, borderRadius: 12, backgroundColor: 'rgba(255,253,247,0.7)', alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 22, fontWeight: '900', color: C.accent },
  itemName: { fontSize: 12, fontWeight: '800', color: C.ink, textAlign: 'center' },
  itemSub: { fontSize: 11, color: C.mute },
  count: { fontSize: 14, fontWeight: '900', color: C.mute },
});
