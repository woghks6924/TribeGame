import { Canvas as RawCanvas } from '@react-three/fiber';
import { Component } from 'react';
import type { ComponentProps, ReactNode } from 'react';

export { useFrame, useLoader } from '@react-three/fiber';

/** WebGL 을 못 쓰는 브라우저에서도 화면 전체가 죽지 않게, 3D 칸만 비워 둔다. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('3D 를 그릴 수 없어 비워 둡니다', e);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Canvas(props: ComponentProps<typeof RawCanvas>) {
  return (
    <Guard>
      <RawCanvas {...props} />
    </Guard>
  );
}
