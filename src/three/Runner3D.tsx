import { useRef } from 'react';
import type { RefObject } from 'react';
import type { Group } from 'three';
import { YARN } from '../game';
import type { YarnColor } from '../game';
import { Avatar, MonsterModel, PetModel, Shadow } from './Models';
import type { PetType } from '../game';
import { Canvas, useFrame } from './fiber';
import { PROP_FILES } from './modelFiles';
import { StaticModel } from './StaticModel';

/**
 * 무한 달리기의 3D 화면. 캐릭터 뒤에서 내려다보는 시점으로, 길 위의 것들이 앞에서 다가온다.
 * 규칙과 진행은 src/ui/EndlessRun.tsx 가 갖고 있고, 여기는 매 프레임 advance 를 부르고 그리기만 한다.
 * 단위는 미터. 캐릭터는 z=0 에 서 있고 세계가 +z 로 흘러온다.
 */
export type RunThing = { lane: 0 | 1 | 2; kind: 'bug' | 'yarn' | 'boost'; color: YarnColor; taken?: boolean };
export type RunRow = { at: number; things: RunThing[] };
/** y: 점프 높이(m). pet: 옆에서 같이 뛰는 펫 */
export type RunState = { d: number; x: number; y: number; rows: RunRow[]; over: boolean; boost: number };

const LANE = 1.7;
const DECO_GAP = 8;
const DECO_N = 9;

function Scene({ game, advance, pet }: { game: RefObject<RunState | null>; advance: (dt: number) => void; pet: PetType | null }) {
  const world = useRef<Group>(null);
  const me = useRef<Group>(null);
  const deco = useRef<Group>(null);
  const shadow = useRef<Group>(null);
  const aura = useRef<Group>(null);
  const spin = useRef<Group[]>([]);
  const lines = useRef<Group>(null);
  useFrame(({ camera }, dt) => {
    advance(Math.min(dt, 0.05));
    const gm = game.current;
    if (!gm) return;
    if (world.current) world.current.position.z = gm.d;
    if (deco.current) deco.current.position.z = gm.d % DECO_GAP;
    for (const g of spin.current) if (g) g.rotation.y += dt * 3;
    // 속도선: 빠를수록(부스터일 때 더) 진하게 보인다
    if (lines.current) {
      lines.current.position.z = (gm.d * 2.2) % 6;
      lines.current.visible = gm.boost > 0 || gm.d > 120;
    }
    if (me.current) {
      const tx = (gm.x - 1) * LANE;
      // 줄을 바꾸는 동안 몸을 살짝 기울인다
      me.current.rotation.z = (me.current.position.x - tx) * 0.25;
      me.current.position.x = tx;
      me.current.position.y = gm.y;
      if (aura.current) {
        aura.current.visible = gm.boost > 0;
        aura.current.rotation.y += dt * 4;
        aura.current.scale.setScalar(1 + Math.sin(gm.d * 3) * 0.06);
      }
      // 그림자는 바닥에 남고, 높이 뛸수록 작아진다
      if (shadow.current) {
        shadow.current.position.x = tx;
        shadow.current.scale.setScalar(1 - Math.min(0.5, gm.y * 0.25));
      }
      // 카메라가 캐릭터를 조금 따라가서 줄을 바꾸는 느낌이 난다
      camera.position.x += (tx * 0.45 - camera.position.x) * Math.min(1, dt * 6);
    }
  });
  const gm = game.current;
  // 별 목록은 그릴 때마다 새로 모은다(지나간 별을 붙잡고 있지 않게)
  spin.current = [];
  return (
    <>
      <color attach="background" args={['#BFE3F7']} />
      <fog attach="fog" args={['#BFE3F7', 26, 56]} />
      <hemisphereLight args={['#ffffff', '#9FB9D6', 1.2]} />
      <directionalLight position={[4, 10, 6]} intensity={0.7} />

      {/* 바다와 얼음 길. 평평한 면은 빛 계산 없이 제 색 그대로 칠한다(회색으로 죽지 않게). */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, -30]}>
        <planeGeometry args={[90, 110]} />
        <meshBasicMaterial color="#4FB3E8" toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -30]}>
        <planeGeometry args={[LANE * 3 + 0.9, 110]} />
        <meshBasicMaterial color="#E9F7FF" toneMapped={false} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[k * (LANE * 1.5 + 0.3), 0.005, -30]}>
          <planeGeometry args={[0.3, 110]} />
          <meshBasicMaterial color="#A9DCF7" toneMapped={false} />
        </mesh>
      ))}

      {/* 흘러가는 것들: 줄 구분선과 길가 눈더미. 한 칸만큼 움직이고 되돌아가서 끝없이 이어져 보인다. */}
      <group ref={deco}>
        {Array.from({ length: DECO_N }, (_, i) => {
          const z = 6 - i * DECO_GAP;
          return (
            <group key={i} position={[0, 0, z]}>
              {[-LANE / 2, LANE / 2].map((x) => (
                <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, 0]}>
                  <planeGeometry args={[0.14, 2.6]} />
                  <meshBasicMaterial color="#BFE2F5" toneMapped={false} />
                </mesh>
              ))}
              {/* 길가 나무(눈 덮인 소나무 느낌으로 옅게 물들임) */}
              <group position={[-LANE * 1.5 - 1.3, 0, -2]}>
                <StaticModel file={PROP_FILES.treePine} height={2.2} color="#DDEFF7" fallback={<Snow r={0.9} h={1.6} />} />
              </group>
              <group position={[LANE * 1.5 + 1.5, 0, -5]}>
                <StaticModel file={i % 2 ? PROP_FILES.treeRound : PROP_FILES.treePine} height={1.8} color="#DDEFF7" fallback={<Snow r={0.7} h={1.2} />} />
              </group>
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
                ) : th.kind === 'boost' ? (
                  <group position={[0, 0.8, 0]} ref={(g) => void (g && !spin.current.includes(g) && spin.current.push(g))}>
                    <mesh>
                      <octahedronGeometry args={[0.42, 0]} />
                      <meshLambertMaterial color="#F2B632" emissive="#8A5A00" flatShading />
                    </mesh>
                  </group>
                ) : (
                  <group position={[0, 0.3, 0]}>
                    <StaticModel
                      file={PROP_FILES.yarn}
                      height={th.color === 'gold' ? 0.95 : 0.6}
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
      <group ref={lines} visible={false}>
        {Array.from({ length: 14 }, (_, i) => {
          const side = i % 2 ? 1 : -1;
          return (
            <mesh key={i} position={[side * (2.8 + (i % 3) * 0.7), 0.6 + (i % 4) * 0.7, -i * 3.1]}>
              <boxGeometry args={[0.04, 0.04, 2.2]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.7} />
            </mesh>
          );
        })}
      </group>

      <group ref={me}>
        <group ref={aura} visible={false} position={[0, 0.95, 0]}>
          <mesh>
            <torusGeometry args={[0.95, 0.06, 8, 32]} />
            <meshBasicMaterial color="#F2B632" transparent opacity={0.8} />
          </mesh>
        </group>
        <group rotation={[0, Math.PI, 0]}>
          <Avatar motion={gm?.over ? 'hit' : 'run'} once={gm?.over} />
          {pet ? (
            <group position={[-0.95, 0, -0.9]}>
              <PetModel type={pet} hop={!gm?.over} />
            </group>
          ) : null}
        </group>
      </group>
      <group ref={shadow}>
        <Shadow />
      </group>
    </>
  );
}

function Snow({ r, h }: { r: number; h: number }) {
  return (
    <mesh position={[0, h / 2 - 0.3, 0]}>
      <coneGeometry args={[r, h, 6]} />
      <meshLambertMaterial color="#FFFFFF" emissive="#8FA9BC" flatShading />
    </mesh>
  );
}

export function Runner3D(props: { game: RefObject<RunState | null>; advance: (dt: number) => void; pet: PetType | null }) {
  return (
    <Canvas camera={{ position: [0, 3.3, 5.6], fov: 55 }} onCreated={({ camera }) => camera.lookAt(0, 1.2, -6)}>
      <Scene {...props} />
    </Canvas>
  );
}
