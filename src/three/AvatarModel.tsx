import { Component, Suspense, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { AnimationMixer, Box3, Group, LoopOnce, LoopRepeat, Mesh, MeshLambertMaterial, SphereGeometry, Vector3 } from 'three';
import type { AnimationAction, AnimationClip } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSET_SPEC } from '../assets-spec/spec';
import type { AvatarSkin, Clip } from '../assets-spec/spec';
import { useFrame, useLoader } from './fiber';
import { AVATAR_FILES } from './modelFiles';
import { loadableModel } from './modelUrl';

/** 지금 모델에 없는 동작은 있는 것으로 대신한다. 동작이 추가되면 이 표는 저절로 안 쓰인다. */
const FALLBACK: Partial<Record<Clip, Clip>> = { attack: 'run', hit: 'idle', win: 'idle', lose: 'idle', walk: 'idle', run: 'walk', sit: 'idle', sleep: 'idle' };

type Built = { root: Group; mixer: AnimationMixer; actions: Map<string, AnimationAction> };

function build(gltfScene: Group, clips: AnimationClip[], keyring: boolean): Built {
  // 같은 모델을 여러 화면(탐험, 캐릭터, 전투)에서 동시에 쓰므로 뼈대까지 복제한다.
  const model = cloneSkinned(gltfScene) as Group;
  model.updateMatrixWorld(true);
  // 키를 규격(1.8m)에 맞추고 발바닥을 바닥(y=0)에 둔다. 모델마다 단위가 달라서 불러올 때 잰다.
  const box = new Box3().setFromObject(model, true);
  const height = box.max.y - box.min.y || 1;
  const s = ASSET_SPEC.avatar.height / height;
  model.scale.multiplyScalar(s);
  model.position.y -= box.min.y * s;
  const socket = keyring ? model.getObjectByName('socket_hip_R') : undefined;
  if (socket) {
    // 뼈 단위가 모델마다 다르다(cm 또는 m). 실제 크기로 지름 약 8cm 가 되게 소켓의 배율로 나눈다.
    model.updateMatrixWorld(true);
    const k = socket.getWorldScale(new Vector3()).x || 1;
    socket.add(new Mesh(new SphereGeometry(0.04 / k, 12, 10), new MeshLambertMaterial({ color: '#C99A1C' })));
  }
  const root = new Group();
  root.add(model);
  const mixer = new AnimationMixer(model);
  const actions = new Map<string, AnimationAction>();
  for (const c of clips) actions.set(c.name, mixer.clipAction(c));
  return { root, mixer, actions };
}

function pick(actions: Map<string, AnimationAction>, clip: Clip): AnimationAction | undefined {
  let c: Clip | undefined = clip;
  for (let i = 0; i < 3 && c; i++) {
    const a = actions.get(c);
    if (a) return a;
    c = FALLBACK[c];
  }
  return actions.get('idle') ?? actions.values().next().value;
}

function Loaded({ skin, motion, keyring, once, still }: { skin: AvatarSkin; motion: Clip; keyring: boolean; once?: boolean; still?: boolean }) {
  const gltf = useLoader(GLTFLoader, loadableModel(AVATAR_FILES[skin])) as unknown as { scene: Group; animations: AnimationClip[] };
  const built = useMemo(() => build(gltf.scene, gltf.animations, keyring), [gltf, keyring]);

  useEffect(() => {
    const next = pick(built.actions, motion);
    if (!next) return;
    for (const a of built.actions.values()) if (a !== next && a.isRunning()) a.fadeOut(0.2);
    next.reset();
    next.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = !!once;
    next.fadeIn(still ? 0 : 0.2).play();
    // still: 동작의 첫 자세로 멈춰 선다(방처럼 가만히 서 있어야 하는 곳).
    next.paused = !!still;
  }, [built, motion, once, still]);

  useEffect(() => () => void built.mixer.stopAllAction(), [built]);
  useFrame((_, dt) => built.mixer.update(Math.min(dt, 0.1)));
  return <primitive object={built.root} />;
}

/** 모델을 못 불러오면 회색 상자로 돌아간다. 화면이 통째로 죽지 않게 하는 안전망. 펫·몬스터·소품도 쓴다. */
export class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn('3D 모델을 불러오지 못해 회색 상자로 대신합니다', e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** 생성 에셋 아바타. 불러오는 동안과 실패했을 때는 fallback(회색 상자)을 보여준다. */
export function AvatarModel({ skin, motion, keyring, once, still, fallback }: { skin: AvatarSkin; motion: Clip; keyring: boolean; once?: boolean; still?: boolean; fallback: ReactNode }) {
  // key: 다른 아바타로 바꾸면 실패 상태도 새로 시작한다.
  return (
    <ModelBoundary key={skin} fallback={fallback}>
      <Suspense fallback={fallback}>
        <Loaded skin={skin} motion={motion} keyring={keyring} once={once} still={still} />
      </Suspense>
    </ModelBoundary>
  );
}
