import { Tabs } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { C } from '../ui/theme';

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
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.accent, tabBarInactiveTintColor: C.mute, tabBarStyle: { backgroundColor: C.panel, borderTopColor: C.line }, tabBarLabelStyle: { fontSize: 13, fontWeight: '600' }, tabBarIconStyle: { display: 'none' } }}>
        <Tabs.Screen name="index" options={{ title: '지도' }} />
        <Tabs.Screen name="character" options={{ title: '캐릭터' }} />
        <Tabs.Screen name="crew" options={{ title: '크루' }} />
      </Tabs>
    </SafeAreaProvider>
  );
}
