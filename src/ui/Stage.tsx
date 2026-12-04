import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import { Canvas } from '../three/fiber';
import { C } from './theme';

/**
 * 배경 그림 위에 투명한 3D 를 얹는 무대. 캐릭터 진열장, 전투 화면에 쓴다.
 * eye: 카메라 위치, look: 바라보는 높이. overlay: 무대 위에 얹는 2D(리본, 배지).
 */
export function Stage({ image, height, eye, look, children, overlay }: { image: ImageSourcePropType; height: number; eye: [number, number, number]; look: number; children: ReactNode; overlay?: ReactNode }) {
  return (
    <View style={[st.stage, { height }]}>
      <Image source={image} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <Canvas camera={{ position: eye, fov: 32 }} onCreated={({ camera }) => camera.lookAt(0, look, 0)}>
        {children}
      </Canvas>
      {overlay ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {overlay}
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  stage: { borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderBottomWidth: 6, borderColor: C.shade, backgroundColor: C.cream },
});
