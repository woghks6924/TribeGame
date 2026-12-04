import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Image, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CharacterScreen from '../src/app/character';
import CrewScreen from '../src/app/crew';
import DexScreen from '../src/app/dex';
import ShopScreen from '../src/app/shop';
import { ICON } from '../src/ui/images';
import { Intro } from '../src/ui/Intro';
import MapScreen from '../src/app/index';
import { useStore } from '../src/state/store';
import { C } from '../src/ui/theme';

/**
 * 웹 미리보기 전용 시작점. 링크 하나로 폰 브라우저에서 규칙과 화면 흐름을 확인하려는 용도다.
 * 아이폰 앱은 이 폴더를 쓰지 않는다. Expo Router 대신 탭을 직접 바꾸고, build.mjs(esbuild)로 묶는다.
 * 지도는 src/ui/GameMap.web.tsx, 3D는 src/three/fiber.web.ts 가 대신 쓰인다.
 */
const TABS = [
  { key: 'map', title: '탐험', icon: 'map', Screen: MapScreen },
  { key: 'character', title: '캐릭터', icon: 'figure', Screen: CharacterScreen },
  { key: 'shop', title: '뜨개방', icon: 'shop', Screen: ShopScreen },
  { key: 'dex', title: '도감', icon: 'paw', Screen: DexScreen },
  { key: 'crew', title: '크루', icon: 'flag', Screen: CrewScreen },
] as const;

function WebApp() {
  const [tab, setTab] = useState(0);
  const sync = useStore((s) => s.sync);
  useEffect(() => sync(), [sync]);
  const Screen = TABS[tab].Screen;
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 560 }}>
          <View style={{ flex: 1 }}>
            <Screen />
          </View>
          <View style={{ flexDirection: 'row', backgroundColor: C.panel, borderTopWidth: 3, borderTopColor: C.line }}>
            {TABS.map((t, i) => (
              <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={`${t.title} 탭`} onPress={() => setTab(i)} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingTop: 6, paddingBottom: 10, height: 68 }}>
                <View pointerEvents="none">
                  <Image source={ICON[t.icon]} style={{ width: tab === i ? 34 : 28, height: tab === i ? 34 : 28, opacity: tab === i ? 1 : 0.55 }} />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '800', color: tab === i ? C.accent : C.mute }}>{t.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <Intro />
    </SafeAreaProvider>
  );
}

createRoot(document.getElementById('root')!).render(<WebApp />);
