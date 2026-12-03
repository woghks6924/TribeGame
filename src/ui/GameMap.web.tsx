import { View } from 'react-native';
import { CORRIDORS, RIVER, SEOUL, YARN, hasPet } from '../game';
import type { DayWorld, GameState, LatLng } from '../game';
import { C } from './theme';

/**
 * 웹 미리보기용 단순 지도. 애플 지도가 웹에서 안 되므로 같은 좌표를 그림으로만 옮긴다.
 * 가로 1000 기준. 위도 1도가 경도 1도보다 길어서 세로를 그만큼 늘린다.
 */
const W = 1000;
const K = 1 / Math.cos((SEOUL.center.lat * Math.PI) / 180);
const H = Math.round(((SEOUL.north - SEOUL.south) / (SEOUL.east - SEOUL.west)) * W * K);
const x = (p: LatLng) => ((p.lng - SEOUL.west) / (SEOUL.east - SEOUL.west)) * W;
const y = (p: LatLng) => ((SEOUL.north - p.lat) / (SEOUL.north - SEOUL.south)) * H;
const pts = (line: LatLng[]) => line.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
const mPerUnit = ((SEOUL.east - SEOUL.west) * 111_320 * Math.cos((SEOUL.center.lat * Math.PI) / 180)) / W;

export function GameMap({ game: g, world, me }: { game: GameState; world: DayWorld; me?: LatLng | null }) {
  const todays = g.today.routes > 0 ? g.knitRoutes.slice(-g.today.routes) : [];
  const dragon = hasPet(g, 'dragon') || !!g.hidden?.revealed;
  return (
    <View style={{ backgroundColor: C.panel, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ display: 'block', width: '100%' }} role="img" aria-label="오늘의 실 지도">
        <polyline points={pts(RIVER)} fill="none" stroke={C.line} strokeWidth={600 / mPerUnit} strokeLinecap="round" strokeLinejoin="round" />
        {CORRIDORS.map((c) => (
          <g key={c.id}>
            <polyline points={pts(c.line)} fill="none" stroke={C.box} strokeWidth={2} strokeDasharray="3 7" />
            <text x={x(c.line[Math.floor(c.line.length / 2)])} y={y(c.line[Math.floor(c.line.length / 2)]) - 12} fontSize={22} fill={C.mute} textAnchor="middle">
              {c.name}
            </text>
          </g>
        ))}
        {g.knitRoutes.map((r, i) => (
          <polyline key={`k${i}`} points={pts(r)} fill="none" stroke={C.box} strokeWidth={6} strokeDasharray="10 8" strokeLinejoin="round" />
        ))}
        {todays.map((r, i) => (
          <polyline key={`t${i}`} points={pts(r)} fill="none" stroke={C.accent} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {g.hidden && !dragon && g.hidden.hint ? <circle cx={x(g.hidden.hint)} cy={y(g.hidden.hint)} r={700 / mPerUnit} fill={C.bad} fillOpacity={0.16} stroke={C.bad} strokeOpacity={0.5} /> : null}
        {world.yarns
          .filter((yn) => !g.today.collected.includes(yn.id))
          .map((yn) => (
            <circle key={yn.id} cx={x(yn.pos)} cy={y(yn.pos)} r={yn.color === 'gold' || yn.color === 'silver' ? 13 : 10} fill={YARN[yn.color].hex} stroke="#fff" strokeWidth={3} />
          ))}
        {g.today.bugDone ? null : <rect x={x(world.bug.pos) - 11} y={y(world.bug.pos) - 11} width={22} height={22} fill={C.ink} stroke="#fff" strokeWidth={3} transform={`rotate(45 ${x(world.bug.pos)} ${y(world.bug.pos)})`} />}
        {g.hidden && dragon ? <rect x={x(g.hidden.pos) - 14} y={y(g.hidden.pos) - 14} width={28} height={28} fill={C.bad} stroke="#fff" strokeWidth={3} transform={`rotate(45 ${x(g.hidden.pos)} ${y(g.hidden.pos)})`} /> : null}
        {me ? <circle cx={x(me)} cy={y(me)} r={15} fill={C.accent} stroke="#fff" strokeWidth={5} /> : null}
      </svg>
    </View>
  );
}
