import { useRef } from 'react';
import type { RefObject } from 'react';
import type { Group } from 'three';
import { YARN } from '../game';
import type { YarnColor } from '../game';
import { Avatar, MonsterModel, Shadow } from './Models';
import { Canvas, useFrame } from './fiber';
import { PROP_FILES } from './modelFiles';
import { StaticModel } from './StaticModel';

/**
 * 무한 달리기의 3D 화면. 캐릭터 뒤에서 내려다보는 시점으로, 길 위의 것들이 앞에서 다가온다.
 * 규칙과 진행은 src/ui/EndlessRun.tsx 가 갖고 있고, 여기는 매 프레임 advance 를 부르고 그리기만 한다.
 * 단위는 미터. 캐릭터는 z=0 에 서 있고 세계가 +z 로 흘러온다.
 */
export type RunThing = { lane: 0 | 1 | 2; kind: 'bug' | 'yarn'; color: YarnColor; taken?: boolean };
export type RunRow = { at: number; things: RunThing[] };
export type RunState = { d: number; x: number; rows: RunRow[]; over: boolean };

const LANE = 1.7;
const DECO_GAP = 8;
const DECO_N = 9;

function Scene({ game, advance }: { game: RefObject<RunState | null>; advance: (dt: number) => void }) {
  const world = useRef<Group>(null);
  const me = useRef<Group>(null);
  const deco = useRef<Group>(null);
  useFrame((_, dt) => {
    advance(Math.min(dt, 0.05));
    const gm = game.current;
    if (!gm) return;
    if (world.current) world.current.position.z = gm.d;
    if (deco.current) deco.current.position.z = gm.d % DECO_GAP;
    if (me.current) {
      const tx = (gm.x - 1) * LANE;
      // 줄을 바꾸는 동안 몸을 살짝 기울인다
      me.current.rotation.z = (me.current.position.x - tx) * 0.25;
      me.current.position.x = tx;
    }
  });
  const gm = game.current;
  return (
    <>
      <color attach="background" args={['#CFE6F5']} />
      <fog attach="fog" args={['#CFE6F5', 24, 54]} />
      <hemisphereLight args={['#ffffff', '#9FB9D6', 1.05]} />
      <directionalLight position={[4, 10, 6]} intensity={0.6} />

      {/* 물과 길 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, -30]}>
        <planeGeometry args={[80, 100]} />
        <meshLambertMaterial color="#8FC4E6" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -30]}>
        <planeGeometry args={[LANE * 3 + 0.8, 100]} />
        <meshLambertMaterial color="#F1F8FC" />
      </mesh>

      {/* 흘러가는 것들: 줄 구분선과 길가 눈더미. 한 칸만큼 움직이고 되돌아가서 끝없이 이어져 보인다. */}
      <group ref={deco}>
        {Array.from({ length: DECO_N }, (_, i) => {
          const z = 6 - i * DECO_GAP;
          return (
            <group key={i} position={[0, 0, z]}>
              {[-LANE / 2, LANE / 2].map((x) => (
                <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, 0]}>
                  <planeGeometry args={[0.12, 2.4]} />
                  <meshBasicMaterial color="#CFE3F0" />
                </mesh>
              ))}
              <mesh position={[-LANE * 1.5 - 1.2, 0.35, -2]}>
                <coneGeometry args={[0.7, 1.3, 7]} />
                <meshLambertMaterial color="#FFFFFF" flatShading />
              </mesh>
              <mesh position={[LANE * 1.5 + 1.4, 0.3, -5]}>
                <coneGeometry args={[0.6, 1.1, 7]} />
                <meshLambertMaterial color="#FFFFFF" flatShading />
              </mesh>
            </group>
          );
        })}
      </group>

      <group ref={world}>
        {gm?.rows.map((row) =>
          row.things.map((th, i) =>
            th.taken ? null : (
              <group key={`${row.at}-${i}`} position={[(th.lane - 1) * LANE, 0, -row.at]}>
                {th.kind === 'bug' ? (
                  <MonsterModel hidden={false} />
                ) : (
                  <group position={[0, 0.35, 0]}>
                    <StaticModel
                      file={PROP_FILES.yarn}
                      height={0.7}
                      color={YARN[th.color].hex}
                      fallback={
                        <mesh position={[0, 0.35, 0]}>
                          <icosahedronGeometry args={[0.35, 1]} />
                          <meshLambertMaterial color={YARN[th.color].hex} flatShading />
                        </mesh>
                      }
                    />
                  </group>
                )}
              </group>
            ),
          ),
        )}
      </group>

      {/* 캐릭터는 화면 안쪽(-z)을 보고 달린다 */}
      <group ref={me}>
        <Shadow />
        <group rotation={[0, Math.PI, 0]}>
          <Avatar motion={gm?.over ? 'hit' : 'run'} once={gm?.over} />
        </group>
      </group>
    </>
  );
}

export function Runner3D(props: { game: RefObject<RunState | null>; advance: (dt: number) => void }) {
  return (
    <Canvas camera={{ position: [0, 3.6, 6.4], fov: 52 }} onCreated={({ camera }) => camera.lookAt(0, 1.1, -6)}>
      <Scene {...props} />
    </Canvas>
  );
}
