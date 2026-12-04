import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Image } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { Intro } from '../ui/Intro';
import { ICON } from '../ui/images';
import type { IconName } from '../ui/images';
import { C } from '../ui/theme';

/** 탭 아이콘. 고른 탭은 크게, 나머지는 흐리게. */
const tabIcon = (name: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Image source={ICON[name]} style={{ width: focused ? 34 : 28, height: focused ? 34 : 28, opacity: focused ? 1 : 0.55 }} />;
  };

export default function RootLayout() {
  const sync = useStore((s) => s.sync);
  // 앱을 다시 앞으로 가져올 때마다 날짜가 바뀌었는지 확인한다.
  useEffect(() => {
    sync();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => sub.remove();
  }, [sync]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.accent, tabBarInactiveTintColor: C.mute, tabBarStyle: { backgroundColor: C.panel, borderTopColor: C.line, borderTopWidth: 3, height: 84 }, tabBarLabelStyle: { fontSize: 12, fontWeight: '800' } }}>
        <Tabs.Screen name="index" options={{ title: '탐험', tabBarIcon: tabIcon('map') }} />
        <Tabs.Screen name="character" options={{ title: '캐릭터', tabBarIcon: tabIcon('figure') }} />
        <Tabs.Screen name="shop" options={{ title: '뜨개방', tabBarIcon: tabIcon('shop') }} />
        <Tabs.Screen name="dex" options={{ title: '도감', tabBarIcon: tabIcon('paw') }} />
        <Tabs.Screen name="crew" options={{ title: '크루', tabBarIcon: tabIcon('flag') }} />
      </Tabs>
      <Intro />
    </SafeAreaProvider>
  );
}
