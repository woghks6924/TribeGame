import { useFrame } from './fiber';
import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { Group } from 'three';
import { ASSET_SPEC } from '../assets-spec/spec';
import type { AvatarSkin, Clip } from '../assets-spec/spec';
import { AvatarModel } from './AvatarModel';
import { CONFIG } from '../game';
import type { MonsterKind, PetType } from '../game';
import { useStore } from '../state/store';
import { MONSTER_FILES, PET_FILES } from './modelFiles';
import { StaticModel } from './StaticModel';

/**
 * 3D 모델 입구. 생성 에셋(GLB)을 쓰고, 불러오는 중이거나 실패하면 회색 상자를 보여준다.
 * 크기와 원점은 ASSET_SPEC 을 따른다.
 */
type V3 = [number, number, number];
function Box({ size, at, color }: { size: V3; at: V3; color: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

export function Lights() {
  return (
    <>
      <hemisphereLight args={['#ffffff', '#8A929A', 0.95]} />
      <directionalLight position={[2, 4, 3]} intensity={0.55} />
    </>
  );
}
/** 발밑의 부드러운 그림자. 배경 그림 위에 세울 때 바닥 대신 쓴다. */
export function Shadow({ r = 0.6 }: { r?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
      <circleGeometry args={[r, 32]} />
      <meshBasicMaterial color="#3A2E1A" transparent opacity={0.18} depthWrite={false} />
    </mesh>
  );
}
export function Floor() {
  return (
    <mesh position={[0, -0.03, 0]}>
      <cylinderGeometry args={[2.4, 2.4, 0.06, 40]} />
      <meshLambertMaterial color="#B9C0C7" />
    </mesh>
  );
}

const HOOD = '#3449C4';

/**
 * 아바타. skin 을 안 주면 고른 아바타(저장소의 skin)를 쓴다.
 * motion: 규격 동작 이름. once: 한 번만 하고 마지막 자세로 멈춤(공격, 승리 등).
 */
export function Avatar({ skin, keyring = false, groupRef, motion = 'idle', once, still }: { skin?: AvatarSkin; keyring?: boolean; groupRef?: RefObject<Group | null>; motion?: Clip; once?: boolean; still?: boolean }) {
  const chosen = useStore((st) => st.skin);
  return (
    <group ref={groupRef}>
      <AvatarModel skin={skin ?? chosen} motion={motion} keyring={keyring} once={once} still={still} fallback={<BoxAvatar keyring={keyring} />} />
    </group>
  );
}

/** 회색 상자 아바타 (그레이박스). 크기와 원점은 ASSET_SPEC 을 따른다. */
export function BoxAvatar({ keyring = false }: { keyring?: boolean }) {
  const s = ASSET_SPEC.avatar.height / 2.02;
  return (
    <group scale={s}>
      <Box size={[0.5, 0.6, 0.32]} at={[0, 0.95, 0]} color="#9AA2AA" />
      <Box size={[0.16, 0.5, 0.16]} at={[-0.33, 0.95, 0]} color="#8A929A" />
      <Box size={[0.16, 0.5, 0.16]} at={[0.33, 0.95, 0]} color="#8A929A" />
      <Box size={[0.18, 0.4, 0.2]} at={[-0.14, 0.45, 0]} color="#7C848C" />
      <Box size={[0.18, 0.4, 0.2]} at={[0.14, 0.45, 0]} color="#7C848C" />
      {/* 큰 신발: 협업 러닝화가 잘 보이는 비율 */}
      <Box size={[0.3, 0.2, 0.5]} at={[-0.16, 0.14, 0.08]} color="#30363C" />
      <Box size={[0.3, 0.2, 0.5]} at={[0.16, 0.14, 0.08]} color="#30363C" />
      <Box size={[0.56, 0.5, 0.5]} at={[0, 1.52, 0]} color="#C3C9CF" />
      {/* 크루 후드와 귀 */}
      <Box size={[0.64, 0.58, 0.42]} at={[0, 1.54, -0.1]} color={HOOD} />
      <Box size={[0.16, 0.2, 0.1]} at={[-0.22, 1.92, -0.1]} color={HOOD} />
      <Box size={[0.16, 0.2, 0.1]} at={[0.22, 1.92, -0.1]} color={HOOD} />
      <Box size={[0.06, 0.06, 0.02]} at={[-0.12, 1.56, 0.26]} color="#1E2328" />
      <Box size={[0.06, 0.06, 0.02]} at={[0.12, 1.56, 0.26]} color="#1E2328" />
      {keyring ? (
        <mesh position={[0.3, 0.68, 0.2]}>
          <sphereGeometry args={[0.08, 10, 8]} />
          <meshLambertMaterial color="#C99A1C" />
        </mesh>
      ) : null}
    </group>
  );
}

/**
 * 펫. 뼈가 없어서 코드로 움직인다: 서 있을 때는 숨쉬듯 부풀고, hop 이면 통통 뛴다.
 */
export function PetModel({ type, hop = false }: { type: PetType; hop?: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    if (hop) {
      const h = Math.abs(Math.sin(t * 9));
      g.position.y = h * 0.16;
      g.scale.set(1, 0.94 + h * 0.08, 1);
      g.rotation.z = Math.sin(t * 9) * 0.05;
    } else {
      g.position.y = 0;
      g.scale.set(1, 1 + Math.sin(t * 2.2) * 0.025, 1);
      g.rotation.z = 0;
    }
  });
  return (
    <group ref={ref}>
      <StaticModel file={PET_FILES[type]} height={ASSET_SPEC.pet.height} fallback={<BoxPet type={type} />} />
    </group>
  );
}

const PET_COLOR: Record<PetType, string> = { shiba: '#D9A679', otter: '#8FB3D1', squirrel: '#9CC2A5', tiger: '#D8B36A', dragon: '#A9B9C7', haechi: '#D6BE6B' };
/** 회색 상자 펫 (그레이박스). 모델을 불러오는 동안과 실패했을 때 쓴다. */
export function BoxPet({ type }: { type: PetType }) {
  const c = PET_COLOR[type];
  const extra: Record<PetType, ReactNode> = {
    shiba: (
      <>
        <Box size={[0.1, 0.14, 0.06]} at={[-0.12, 0.74, 0.36]} color={c} />
        <Box size={[0.1, 0.14, 0.06]} at={[0.12, 0.74, 0.36]} color={c} />
        <Box size={[0.1, 0.1, 0.2]} at={[0, 0.5, -0.36]} color={c} />
      </>
    ),
    otter: (
      <>
        <Box size={[0.08, 0.06, 0.06]} at={[-0.14, 0.69, 0.34]} color={c} />
        <Box size={[0.08, 0.06, 0.06]} at={[0.14, 0.69, 0.34]} color={c} />
        <Box size={[0.14, 0.1, 0.5]} at={[0, 0.24, -0.5]} color={c} />
      </>
    ),
    squirrel: (
      <>
        <Box size={[0.08, 0.12, 0.06]} at={[-0.12, 0.72, 0.36]} color={c} />
        <Box size={[0.08, 0.12, 0.06]} at={[0.12, 0.72, 0.36]} color={c} />
        <Box size={[0.2, 0.5, 0.2]} at={[0, 0.6, -0.38]} color={c} />
      </>
    ),
    tiger: (
      <>
        <Box size={[0.12, 0.1, 0.06]} at={[-0.13, 0.72, 0.34]} color={c} />
        <Box size={[0.12, 0.1, 0.06]} at={[0.13, 0.72, 0.34]} color={c} />
        <Box size={[0.44, 0.04, 0.08]} at={[0, 0.46, 0]} color="#30363C" />
        <Box size={[0.44, 0.04, 0.08]} at={[0, 0.46, -0.18]} color="#30363C" />
      </>
    ),
    dragon: (
      <>
        <Box size={[0.06, 0.2, 0.06]} at={[-0.1, 0.76, 0.32]} color="#69717A" />
        <Box size={[0.06, 0.2, 0.06]} at={[0.1, 0.76, 0.32]} color="#69717A" />
        <Box size={[0.5, 0.04, 0.3]} at={[-0.42, 0.5, 0]} color="#69717A" />
        <Box size={[0.5, 0.04, 0.3]} at={[0.42, 0.5, 0]} color="#69717A" />
      </>
    ),
    haechi: (
      <>
        <Box size={[0.08, 0.24, 0.08]} at={[0, 0.8, 0.36]} color="#C99A1C" />
        <Box size={[0.46, 0.1, 0.3]} at={[0, 0.5, -0.05]} color="#C99A1C" />
      </>
    ),
  };
  return (
    <group scale={ASSET_SPEC.pet.height / 0.78}>
      <Box size={[0.42, 0.3, 0.62]} at={[0, 0.3, 0]} color={c} />
      <Box size={[0.36, 0.32, 0.32]} at={[0, 0.52, 0.36]} color={c} />
      <Box size={[0.05, 0.05, 0.02]} at={[-0.09, 0.56, 0.53]} color="#1E2328" />
      <Box size={[0.05, 0.05, 0.02]} at={[0.09, 0.56, 0.53]} color="#1E2328" />
      {[-0.14, 0.14].map((x) => (
        <group key={x}>
          <Box size={[0.1, 0.16, 0.1]} at={[x, 0.08, 0.2]} color={c} />
          <Box size={[0.1, 0.16, 0.1]} at={[x, 0.08, -0.2]} color={c} />
        </group>
      ))}
      {extra[type]}
    </group>
  );
}

/** 좀벌레(애벌레)와 숨은 실도둑. 숨쉬듯 부푼다. */
export function MonsterModel({ hidden, kind, groupRef }: { hidden: boolean; kind?: MonsterKind; groupRef?: RefObject<Group | null> }) {
  // 장소별 몬스터는 아직 모델이 하나라 색을 입혀 구분한다
  const tint = !hidden && kind && kind !== 'thief' && kind !== 'larva' ? CONFIG.monsters[kind].tint : undefined;
  const breathe = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (breathe.current) breathe.current.scale.set(1, 1 + Math.sin(clock.elapsedTime * 1.8) * 0.04, 1);
  });
  return (
    <group ref={groupRef}>
      <group ref={breathe}>
        <StaticModel
          file={hidden ? MONSTER_FILES.hidden : MONSTER_FILES.bug}
          height={hidden ? ASSET_SPEC.monster.hiddenHeight : ASSET_SPEC.monster.height}
          color={tint}
          fallback={<BoxMonster hidden={hidden} />}
        />
      </group>
    </group>
  );
}

/** 회색 상자 몬스터 (그레이박스) */
export function BoxMonster({ hidden }: { hidden: boolean }) {
  const r = (hidden ? ASSET_SPEC.monster.hiddenHeight : ASSET_SPEC.monster.height) / 2;
  return (
    <group>
      <mesh position={[0, r + 0.05, 0]}>
        <icosahedronGeometry args={[r, 0]} />
        <meshLambertMaterial color={hidden ? '#7A2E2A' : '#30363C'} flatShading />
      </mesh>
      {[-0.36, 0.36].map((x) => (
        <mesh key={x} position={[x * r, r + 0.2, r * 0.8]}>
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshLambertMaterial color="#F6F7F8" />
        </mesh>
      ))}
    </group>
  );
}

/** 캐릭터 탭의 회전 무대 */
export function Turntable({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.5) * 0.7;
  });
  return <group ref={ref}>{children}</group>;
}
