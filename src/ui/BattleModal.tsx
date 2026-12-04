import { useFrame } from '../three/fiber';
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Modal, Text, View } from 'react-native';
import type { Group } from 'three';
import type { BattleResult, MonsterKind, Pet } from '../game';
import { Avatar, Lights, MonsterModel, PetModel, Shadow } from '../three/Models';
import { Stage } from './Stage';
import { UI } from './images';
import { Bar, Btn, Hearts, s } from './bits';
import { C } from './theme';

type Pulse = { lunge: number; shake: number; back: number };

function Scene({ pulse, pet, hidden, kind, beaten }: { pulse: RefObject<Pulse>; pet: Pet | null; hidden: boolean; kind?: MonsterKind; beaten: boolean }) {
  const av = useRef<Group>(null);
  const mo = useRef<Group>(null);
  useFrame(() => {
    const p = pulse.current;
    p.lunge *= 0.86;
    p.shake *= 0.86;
    p.back *= 0.86;
    if (av.current) av.current.position.x = p.lunge - p.back * 0.5;
    if (mo.current) {
      mo.current.position.x = -p.back + (Math.random() - 0.5) * p.shake * 0.3;
      mo.current.scale.setScalar(1 - p.shake * 0.15);
    }
  });
  return (
    <>
      <Lights />
      <group position={[-1.3, 0, 0]} rotation={[0, 1.1, 0]}>
        <Shadow />
        <Avatar groupRef={av} motion={beaten ? 'win' : 'idle'} />
      </group>
      {pet ? (
        <group position={[-1.9, 0, 0.8]} rotation={[0, 1.2, 0]}>
          <PetModel type={pet.type} />
        </group>
      ) : null}
      {beaten ? null : (
        <group position={[1.3, 0, 0]} rotation={[0, -1.1, 0]}>
          <MonsterModel hidden={hidden} kind={kind} groupRef={mo} />
        </group>
      )}
    </>
  );
}

/** 전투 결과는 이미 계산돼 있다. 여기서는 그 과정을 차례로 보여주기만 한다. */
export function BattleModal({ battle, pet, workoutLabel, onDone }: { battle: BattleResult | null; pet: Pet | null; workoutLabel: string; onDone: () => void }) {
  const [step, setStep] = useState(-1);
  const pulse = useRef<Pulse>({ lunge: 0, shake: 0, back: 0 });
  const total = battle?.steps.length ?? 0;
  const finished = step >= total;

  useEffect(() => {
    setStep(-1);
  }, [battle]);
  useEffect(() => {
    if (!battle || finished) return;
    const next = battle.steps[step + 1];
    const t = setTimeout(
      () => {
        if (next?.t === 'hit') {
          pulse.current.lunge = 0.9;
          pulse.current.shake = 1;
        } else if (next) {
          pulse.current.back = 0.9;
        }
        setStep((v) => v + 1);
      },
      step < 0 ? 700 : 450,
    );
    return () => clearTimeout(t);
  }, [battle, step, finished]);

  if (!battle) return null;
  const shown = battle.steps.slice(0, Math.max(0, step + 1));
  const lastHit = [...shown].reverse().find((x) => x.t === 'hit');
  const hp = lastHit && lastHit.t === 'hit' ? lastHit.hp : battle.monster.hp;
  const lastHurt = [...shown].reverse().find((x) => x.t === 'hurt');
  const hearts = lastHurt && lastHurt.t === 'hurt' ? lastHurt.hearts : 3;
  const lines = [`${workoutLabel}: ${battle.hits}타. 한 타에 ${battle.dmg} 피해.`].concat(
    shown.map((x) => (x.t === 'hit' ? `${x.n}타째. 남은 체력 ${x.hp}` : x.t === 'block' ? '반격을 막았습니다. 연속으로 뛴 덕분입니다.' : '반격을 맞았습니다.')),
  );
  if (finished) lines.push(battle.win ? '이겼습니다.' : `${battle.reason}. 몬스터가 달아났습니다. 잃은 것은 없습니다.`);

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onDone}>
      <View style={s.sheetBack}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>
            {battle.monster.hidden ? '히든 몬스터 등장: ' : '몬스터 등장: '}
            {battle.monster.name}
          </Text>
          <Stage image={UI.arena} height={220} eye={[0, 2.0, 6.6]} look={0.85}>
            <Scene pulse={pulse} pet={pet} hidden={battle.monster.hidden} kind={battle.monster.kind} beaten={finished && battle.win} />
          </Stage>
          <View style={s.row}>
            <Text style={{ fontSize: 13, color: C.ink }}>{battle.monster.name}</Text>
            <View style={{ flex: 1 }}>
              <Bar value={hp} max={battle.monster.maxHp} color={C.bad} />
            </View>
            <Text style={{ fontSize: 13, color: C.ink, fontVariant: ['tabular-nums'] }}>
              {hp}/{battle.monster.maxHp}
            </Text>
          </View>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: C.ink }}>내 기력</Text>
            <Hearts n={hearts} />
          </View>
          <View style={{ minHeight: 84, gap: 2 }}>
            {lines.slice(-4).map((l, i, a) => (
              <Text key={`${i}-${l}`} style={{ fontSize: 13, color: C.ink, fontWeight: i === a.length - 1 ? '700' : '400' }}>
                {l}
              </Text>
            ))}
          </View>
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Btn ghost label="건너뛰기" disabled={finished} onPress={() => setStep(total)} />
            </View>
            <View style={{ flex: 1 }}>
              <Btn tone={battle.win ? 'gold' : 'blue'} label="확인" disabled={!finished} onPress={onDone} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
