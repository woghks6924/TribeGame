import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CharacterScreen from '../src/app/character';
import CrewScreen from '../src/app/crew';
import MapScreen from '../src/app/index';
import { useStore } from '../src/state/store';
import { C } from '../src/ui/theme';

/**
 * 웹 미리보기 전용 시작점. 링크 하나로 폰 브라우저에서 규칙과 화면 흐름을 확인하려는 용도다.
 * 아이폰 앱은 이 폴더를 쓰지 않는다. Expo Router 대신 탭을 직접 바꾸고, build.mjs(esbuild)로 묶는다.
 * 지도는 src/ui/GameMap.web.tsx, 3D는 src/three/fiber.web.ts 가 대신 쓰인다.
 */
const TABS = [
  { key: 'map', title: '지도', Screen: MapScreen },
  { key: 'character', title: '캐릭터', Screen: CharacterScreen },
  { key: 'crew', title: '크루', Screen: CrewScreen },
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
          <View style={{ flexDirection: 'row', backgroundColor: C.panel, borderTopWidth: 1, borderTopColor: C.line }}>
            {TABS.map((t, i) => (
              <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: tab === i }} onPress={() => setTab(i)} style={{ flex: 1, alignItems: 'center', paddingVertical: 14, borderTopWidth: 2, borderTopColor: tab === i ? C.accent : 'transparent' }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: tab === i ? C.accent : C.mute }}>{t.title}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

createRoot(document.getElementById('root')!).render(<WebApp />);
