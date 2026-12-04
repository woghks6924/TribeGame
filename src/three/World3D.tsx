import { useMemo, useRef } from 'react';
import type { Group } from 'three';
import { CONFIG, CORRIDORS, RIVER, YARN, activePet, hasPet, lintAround, pickupRadiusM, sheltersAround, tilesNear } from '../game';
import type { MapTile, ShapeKind } from '../game';
import type { DayWorld, GameState, LatLng, LiveMode } from '../game';
import { metersBetween } from '../game/geo';
import { Avatar, MonsterModel, PetModel } from './Models';
import { Canvas, useFrame } from './fiber';
import { PROP_FILES, SHELTER_FILES } from './modelFiles';
import { InstancedModels, StaticModel } from './StaticModel';
import type { Placement } from './StaticModel';
import { M_PER_UNIT, cellKey, propsAround, ribbon, tileGeometry, toWorld } from './worldGeometry';

/**
 * 탐험 화면의 3D 세계. 지도 데이터 없이 우리 코스 데이터만으로 그린 그레이박스다.
 * 세계는 고정이고, 내 위치만큼 통째로 반대로 밀어서 캐릭터가 늘 화면 가운데에 서게 한다.
 */
const VIEW_M = 560;
const LINT_VIEW_M = 260;
const PARKS: { c: LatLng; r: number }[] = [
  { c: { lat: 37.5444, lng: 127.0374 }, r: 700 },
  { c: { lat: 37.5097, lng: 127.102 }, r: 750 },
  { c: { lat: 37.5206, lng: 127.1214 }, r: 900 },
  { c: { lat: 37.5512, lng: 126.9882 }, r: 1300 },
];

/** 구운 지형의 면 색과 높이(겹칠 때 위에 오는 순서). 길은 그보다 위. */
const AREA_STYLE: Record<ShapeKind, { color: string; y: number }> = {
  park: { color: '#BDCDBB', y: 0.01 },
  forest: { color: '#A3BCA0', y: 0.015 },
  pitch: { color: '#C9D8C0', y: 0.02 },
  track: { color: '#D69C86', y: 0.025 },
  water: { color: '#9FB9D6', y: 0.03 },
};
const AREA_ORDER: ShapeKind[] = ['park', 'forest', 'pitch', 'track', 'water'];

/** 칸 열쇠로 정하는 0~1 값. 같은 자리는 늘 같은 건물·방향이 된다. */
function hash01(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}
/** 건물 몇 채 중 하나는 가게로 둔다. */
const SHOP_RATE = 0.12;

function TileLayer({ tile }: { tile: MapTile }) {
  const g = tileGeometry(tile);
  return (
    <group>
      {AREA_ORDER.map((k) =>
        g.areas[k] ? (
          <mesh key={k} geometry={g.areas[k]} rotation={[-Math.PI / 2, 0, 0]} position={[0, AREA_STYLE[k].y, 0]}>
            <meshLambertMaterial color={AREA_STYLE[k].color} />
          </mesh>
        ) : null,
      )}
      <mesh geometry={g.streams} position={[0, 0.035, 0]}>
        <meshLambertMaterial color="#9FB9D6" side={2} />
      </mesh>
      <mesh geometry={g.paths} position={[0, 0.05, 0]}>
        <meshLambertMaterial color="#FFFFFF" side={2} />
      </mesh>
    </group>
  );
}

type Props = {
  game: GameState;
  world: DayWorld;
  me: LatLng;
  heading: number;
  mode: LiveMode | 'idle';
  onTapYarn: (id: string) => void;
  onTapBug: () => void;
  onTapShelter: (id: string) => void;
};

function Scene({ game: g, world, me, heading, mode, onTapYarn, onTapBug, onTapShelter }: Props) {
  const bob = useRef<Group>(null);
  const player = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const beacons = useRef<Group[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (bob.current) bob.current.position.y = 0.15 + Math.sin(t * 2.4) * 0.15;
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(t * 3) * 0.03);
    for (const b of beacons.current) {
      b.rotation.y = t * 2;
      b.position.y = 2.5 + Math.sin(t * 2.4) * 0.2;
    }
  });

  const river = useMemo(() => ribbon(RIVER, 600, 0.02), []);
  const paths = useMemo(() => CORRIDORS.map((c) => ({ id: c.id, geo: ribbon(c.line, 34, 0.05) })), []);
  const cell = cellKey(me);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 칸이 바뀔 때만 다시 만든다
  const props = useMemo(() => propsAround(me, VIEW_M), [cell]);
  // 쉼터는 칸이 바뀔 때만 다시 찾는다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shelters = useMemo(() => sheltersAround(me, VIEW_M), [cell]);
  const { buildings, shops, trees, round, pine } = useMemo(() => {
    const b: Placement[] = [];
    const sh: Placement[] = [];
    for (const p of props) {
      if (p.kind !== 'building') continue;
      const r = hash01(p.key);
      const rot = Math.floor(r * 4) * (Math.PI / 2);
      if (r < SHOP_RATE) sh.push({ key: p.key, x: p.x, z: p.z, h: 2.4, rot });
      else b.push({ key: p.key, x: p.x, z: p.z, h: p.h + 1.2, rot });
    }
    // 나무는 둥근 나무와 소나무를 섞는다(공원 쪽은 둥근 나무가 많게)
    const round: Placement[] = [];
    const pine: Placement[] = [];
    for (const p of props) {
      if (p.kind !== 'tree') continue;
      const r = hash01(`t${p.key}`);
      (r < 0.62 ? round : pine).push({ key: p.key, x: p.x, z: p.z, h: p.h * 1.15, rot: r * Math.PI * 2 });
    }
    return { buildings: b, shops: sh, trees: props.filter((p) => p.kind === 'tree'), round, pine };
  }, [props]);

  const lint = g.today.lint < CONFIG.lint.dailyCap ? lintAround(g.day, me, LINT_VIEW_M).filter((f) => !g.today.collected.includes(f.id)) : [];
  const [mx, mz] = toWorld(me);
  // 구운 지형이 있으면 그걸 그리고, 없으면 손으로 찍은 근사 지형을 그린다.
  const tileKeys = tilesNear(me, VIEW_M + 250).map((t) => t.key).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 보이는 타일 목록이 바뀔 때만
  const tiles = useMemo(() => tilesNear(me, VIEW_M + 250), [tileKeys]);
  const real = tiles.length > 0;
  beacons.current = [];
  const pet = activePet(g);
  const near = (p: LatLng) => metersBetween(me, p) <= VIEW_M;
  const exact = g.hidden ? hasPet(g, 'dragon') || !!g.hidden.revealed : false;
  const reach = (mode === 'run' ? pickupRadiusM(pet) : CONFIG.live.tapRadiusM) / M_PER_UNIT;

  return (
    <>
      <color attach="background" args={['#E3E7EA']} />
      <fog attach="fog" args={['#E3E7EA', 34, 62]} />
      <hemisphereLight args={['#ffffff', '#8A929A', 1]} />
      <directionalLight position={[6, 12, 5]} intensity={0.6} />

      <group position={[-mx, 0, -mz]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mx, 0, mz]}>
          <planeGeometry args={[200, 200]} />
          <meshLambertMaterial color="#CDD3D8" />
        </mesh>
        {real ? tiles.map((t) => <TileLayer key={t.key} tile={t} />) : (
          <>
        {PARKS.map((k) => {
          const [x, z] = toWorld(k.c);
          return (
            <mesh key={`${k.c.lat}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, z]}>
              <circleGeometry args={[k.r / M_PER_UNIT, 40]} />
              <meshLambertMaterial color="#BDCDBB" />
            </mesh>
          );
        })}
        <mesh geometry={river}>
          <meshLambertMaterial color="#9FB9D6" side={2} />
        </mesh>
        {paths.map((p) => (
          <mesh key={p.id} geometry={p.geo}>
            <meshLambertMaterial color="#FFFFFF" side={2} />
          </mesh>
        ))}
          </>
        )}
        <InstancedModels
          file={PROP_FILES.building}
          items={buildings}
          fallback={buildings.map((p) => (
            <mesh key={p.key} position={[p.x, p.h / 2, p.z]}>
              <boxGeometry args={[p.h * 0.6, p.h, p.h * 0.6]} />
              <meshLambertMaterial color="#B4BBC2" />
            </mesh>
          ))}
        />
        <InstancedModels file={PROP_FILES.shop} items={shops} fallback={null} />
        <InstancedModels
          file={PROP_FILES.treeRound}
          items={round}
          fallback={trees.map((p) => (
            <mesh key={p.key} position={[p.x, p.h / 2, p.z]}>
              <coneGeometry args={[p.w, p.h, 7]} />
              <meshLambertMaterial color="#9DB29E" flatShading />
            </mesh>
          ))}
        />
        <InstancedModels file={PROP_FILES.treePine} items={pine} fallback={null} />

        {lint.map((f) => {
          const [x, z] = toWorld(f.pos);
          return (
            <mesh key={f.id} position={[x, 0.28, z]} rotation={[0.6, x, 0.4]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshLambertMaterial color="#FFFFFF" flatShading />
            </mesh>
          );
        })}

        <group ref={bob}>
          {world.yarns
            .filter((y) => !g.today.collected.includes(y.id) && near(y.pos))
            .map((y) => {
              const [x, z] = toWorld(y.pos);
              const rare = y.color === 'gold' || y.color === 'silver';
              return (
                <group key={y.id} position={[x, 0.25, z]}>
                  <StaticModel
                    file={PROP_FILES.yarn}
                    height={rare ? 1.15 : 0.85}
                    color={YARN[y.color].hex}
                    fallback={
                      <mesh position={[0, 0.45, 0]}>
                        <icosahedronGeometry args={[rare ? 0.62 : 0.46, 1]} />
                        <meshLambertMaterial color={YARN[y.color].hex} flatShading />
                      </mesh>
                    }
                  />
                  {/* 손가락으로 누르기 쉽게 보이지 않는 큰 판정 */}
                  <mesh position={[0, 0.45, 0]} onClick={() => onTapYarn(y.id)}>
                    <sphereGeometry args={[1.3, 8, 6]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                </group>
              );
            })}
        </group>

        {shelters.map((sh) => {
          const [x, z] = toWorld(sh.pos);
          const done = g.today.shelters.includes(sh.id);
          return (
            <group key={sh.id} position={[x, 0, z]} onClick={() => onTapShelter(sh.id)}>
              <StaticModel
                file={SHELTER_FILES[sh.kind]}
                height={sh.kind === 'store' ? 2 : sh.kind === 'bench' ? 0.9 : 1.5}
                fallback={
                  <mesh position={[0, 0.6, 0]}>
                    <boxGeometry args={[1.2, 1.2, 1.2]} />
                    <meshLambertMaterial color="#E9DCC0" />
                  </mesh>
                }
              />
              {done ? null : (
                <group ref={(gr) => void (gr && !beacons.current.includes(gr) && beacons.current.push(gr))} position={[0, 2.5, 0]}>
                  <mesh>
                    <octahedronGeometry args={[0.38, 0]} />
                    <meshLambertMaterial color="#F2B632" emissive="#8A5A00" flatShading />
                  </mesh>
                </group>
              )}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <ringGeometry args={[CONFIG.shelter.radiusM / M_PER_UNIT - 0.1, CONFIG.shelter.radiusM / M_PER_UNIT, 40]} />
                <meshBasicMaterial color={done ? '#AEB5BC' : '#F2B632'} transparent opacity={0.5} />
              </mesh>
              {/* 누르기 쉽게 큰 판정 */}
              <mesh position={[0, 1, 0]}>
                <sphereGeometry args={[2, 8, 6]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          );
        })}

        {!g.today.bugDone && near(world.bug.pos) ? (
          <group position={[toWorld(world.bug.pos)[0], 0, toWorld(world.bug.pos)[1]]} scale={1.4} onClick={onTapBug}>
            <MonsterModel hidden={false} kind={world.bug.kind} />
          </group>
        ) : null}
        {g.hidden && exact && near(g.hidden.pos) ? (
          <group position={[toWorld(g.hidden.pos)[0], 0, toWorld(g.hidden.pos)[1]]} scale={1.6}>
            <MonsterModel hidden />
          </group>
        ) : null}
        {g.hidden && !exact && g.hidden.hint ? (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[toWorld(g.hidden.hint)[0], 0.08, toWorld(g.hidden.hint)[1]]}>
            <circleGeometry args={[700 / M_PER_UNIT, 48]} />
            <meshBasicMaterial color="#C2413B" transparent opacity={0.18} depthWrite={false} />
          </mesh>
        ) : null}
      </group>

      <group ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
        <mesh>
          <ringGeometry args={[reach - 0.12, reach, 64]} />
          <meshBasicMaterial color="#3449C4" transparent opacity={mode === 'idle' ? 0.25 : 0.6} />
        </mesh>
      </group>
      <group ref={player} rotation={[0, Math.PI - heading, 0]} scale={1.5}>
        <Avatar keyring={g.keyrings.length > 0} motion={mode === 'run' ? 'run' : mode === 'walk' ? 'walk' : 'idle'} />
        {pet ? (
          <group position={[1.1, 0, -0.5]}>
            <PetModel type={pet.type} hop={mode !== 'idle'} />
          </group>
        ) : null}
      </group>
    </>
  );
}

export function World3D(props: Props) {
  return (
    <Canvas camera={{ position: [0, 21, 19], fov: 38 }} onCreated={({ camera }) => camera.lookAt(0, 0.6, -3)}>
      <Scene {...props} />
    </Canvas>
  );
}
