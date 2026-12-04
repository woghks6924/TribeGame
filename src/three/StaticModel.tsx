import { Suspense, useEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Box3, Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, Material, MeshStandardMaterial, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ModelBoundary } from './AvatarModel';
import { useLoader } from './fiber';
import type { ModelFile } from './modelFiles';
import { loadableModel } from './modelUrl';

/**
 * 뼈 없는 정지 모델(펫·몬스터·소품). 불러올 때 키를 맞추고, 발바닥을 바닥(y=0)에, 가운데를 원점에 둔다.
 * Meshy 결과는 모델마다 크기·중심이 달라서 단위를 믿지 않고 잰다.
 */
type Gltf = { scene: Group };

/** 모델을 키 1, 바닥 y=0, 가운데 x=z=0 으로 옮기는 행렬 */
function unitMatrix(scene: Object3D): Matrix4 {
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  const s = 1 / (size.y || 1);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  return new Matrix4().makeScale(s, s, s).multiply(new Matrix4().makeTranslation(-cx, -box.min.y, -cz));
}

/** 색을 입힌 재질은 파일·색마다 하나만 만들어 같이 쓴다(실 뭉치가 수십 개라서). */
const tinted = new Map<string, Material>();
function tint(m: Material, key: string, hex: string): Material {
  const k = `${key}|${m.uuid}|${hex}`;
  let t = tinted.get(k);
  if (!t) {
    t = m.clone();
    (t as MeshStandardMaterial).color?.multiply(new Color(hex));
    tinted.set(k, t);
  }
  return t;
}

function Loaded({ file, height, color }: { file: ModelFile; height: number; color?: string }) {
  const url = loadableModel(file);
  const gltf = useLoader(GLTFLoader, url) as unknown as Gltf;
  const root = useMemo(() => {
    // 정지 모델은 기하·재질을 원본과 같이 쓴다(복제 비용 없음).
    const model = gltf.scene.clone(true);
    if (color) model.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => tint(m, String(url), color)) : tint(mesh.material, String(url), color);
    });
    const g = new Group();
    g.add(model);
    model.applyMatrix4(unitMatrix(gltf.scene));
    g.scale.setScalar(height);
    return g;
  }, [gltf, height, color, url]);
  return <primitive object={root} />;
}

/** 정지 모델 하나. 불러오는 중이거나 실패하면 fallback(회색 상자)을 보여준다. */
export function StaticModel({ file, height, color, fallback }: { file: ModelFile; height: number; color?: string; fallback: ReactNode }) {
  return (
    <ModelBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <Loaded file={file} height={height} color={color} />
      </Suspense>
    </ModelBoundary>
  );
}

export type Placement = { key: string; x: number; z: number; h: number; rot: number };

function LoadedInstances({ file, items }: { file: ModelFile; items: Placement[] }) {
  const gltf = useLoader(GLTFLoader, loadableModel(file)) as unknown as Gltf;
  // 모델 안의 메시마다 키 1 로 맞춘 기하를 한 번만 만든다.
  const parts = useMemo(() => {
    const unit = unitMatrix(gltf.scene);
    const out: { geometry: BufferGeometry; material: Material | Material[] }[] = [];
    gltf.scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) out.push({ geometry: mesh.geometry.clone().applyMatrix4(unit.clone().multiply(mesh.matrixWorld)), material: mesh.material });
    });
    return out;
  }, [gltf]);
  useEffect(() => () => parts.forEach((p) => p.geometry.dispose()), [parts]);

  const group = useMemo(() => {
    const g = new Group();
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    for (const p of parts) {
      const inst = new InstancedMesh(p.geometry, p.material, Math.max(items.length, 1));
      inst.count = items.length;
      items.forEach((it, i) => {
        inst.setMatrixAt(i, m.compose(new Vector3(it.x, 0, it.z), q.setFromAxisAngle(up, it.rot), new Vector3(it.h, it.h, it.h)));
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      g.add(inst);
    }
    return g;
  }, [parts, items]);
  useEffect(() => () => group.children.forEach((c) => (c as InstancedMesh).dispose()), [group]);
  return <primitive object={group} />;
}

/** 같은 모델 여러 개(건물 등)를 한 번에 그린다. 그리기 호출이 메시 수만큼만 생긴다. */
export function InstancedModels({ file, items, fallback }: { file: ModelFile; items: Placement[]; fallback: ReactNode }) {
  return (
    <ModelBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedInstances file={file} items={items} />
      </Suspense>
    </ModelBoundary>
  );
}
