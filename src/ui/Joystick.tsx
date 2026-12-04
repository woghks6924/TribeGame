import { useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { joystick } from '../services/liveLocation';
import { C } from './theme';

const R = 56;
const KNOB = 22;

/** 개발용 조이스틱. 실제 앱에서는 위치가 대신한다. 위로 밀면 북쪽으로 간다. */
export function Joystick() {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [run, setRun] = useState(joystick.run);
  const pan = useMemo(() => {
    const move = (dx: number, dy: number) => {
      const len = Math.hypot(dx, dy);
      const k = len > R - KNOB ? (R - KNOB) / len : 1;
      setKnob({ x: dx * k, y: dy * k });
      joystick.x = (dx * k) / (R - KNOB);
      joystick.y = (-dy * k) / (R - KNOB);
    };
    const stop = () => {
      setKnob({ x: 0, y: 0 });
      joystick.x = 0;
      joystick.y = 0;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => move(e.nativeEvent.locationX - R, e.nativeEvent.locationY - R),
      onPanResponderMove: (_, gs) => move(gs.dx + start.x, gs.dy + start.y),
      onPanResponderStart: (e) => {
        start.x = e.nativeEvent.locationX - R;
        start.y = e.nativeEvent.locationY - R;
      },
      onPanResponderRelease: stop,
      onPanResponderTerminate: stop,
    });
  }, []);

  return (
    <>
      <View style={st.pad} {...pan.panHandlers} accessibilityLabel="이동 조이스틱">
        <View pointerEvents="none" style={[st.knob, { transform: [{ translateX: knob.x }, { translateY: knob.y }] }]} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: run }}
        onPress={() => {
          joystick.run = !run;
          setRun(!run);
        }}
        style={[st.run, run && { backgroundColor: C.accent, borderColor: C.accent }]}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: run ? '#fff' : C.ink }}>{run ? '달리는 중' : '걷는 중'}</Text>
      </Pressable>
    </>
  );
}
const start = { x: 0, y: 0 };

const st = StyleSheet.create({
  pad: { position: 'absolute', left: 14, bottom: 14, width: R * 2, height: R * 2, borderRadius: R, backgroundColor: 'rgba(246,247,248,0.75)', borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  knob: { width: KNOB * 2, height: KNOB * 2, borderRadius: KNOB, backgroundColor: C.ink, opacity: 0.8 },
  run: { position: 'absolute', right: 14, bottom: 14, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: 'rgba(246,247,248,0.9)', borderWidth: 1, borderColor: C.ink },
});
