import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';
import { SEOUL, YARN, hasPet } from '../game';
import type { DayWorld, GameState, LatLng } from '../game';
import { C } from './theme';

const ll = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });

/** 오늘의 실 지도. 웹 미리보기에서는 GameMap.web.tsx 가 대신 쓰인다. */
export function GameMap({ game: g, world, me }: { game: GameState; world: DayWorld; me?: LatLng | null }) {
  const exact = g.hidden ? hasPet(g, 'dragon') || !!g.hidden.revealed : false;
  const todays = g.today.routes > 0 ? g.knitRoutes.slice(-g.today.routes) : [];
  return (
    <MapView style={st.map} initialRegion={{ latitude: SEOUL.center.lat, longitude: SEOUL.center.lng, latitudeDelta: 0.13, longitudeDelta: 0.2 }} showsPointsOfInterests={false} toolbarEnabled={false}>
      {g.knitRoutes.map((r, i) => (
        <Polyline key={`k${i}`} coordinates={r.map(ll)} strokeColor={C.box} strokeWidth={3} lineDashPattern={[6, 5]} />
      ))}
      {todays.map((r, i) => (
        <Polyline key={`t${i}`} coordinates={r.map(ll)} strokeColor={C.accent} strokeWidth={5} />
      ))}
      {world.yarns
        .filter((y) => !g.today.collected.includes(y.id))
        .map((y) => (
          <Marker key={y.id} coordinate={ll(y.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[st.yarn, { backgroundColor: YARN[y.color].hex }, (y.color === 'gold' || y.color === 'silver') && st.yarnRare]} />
          </Marker>
        ))}
      {g.today.bugDone ? null : (
        <Marker coordinate={ll(world.bug.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="좀벌레">
          <View style={st.bug} />
        </Marker>
      )}
      {g.hidden && exact ? (
        <Marker coordinate={ll(g.hidden.pos)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={g.hidden.name}>
          <View style={[st.bug, { backgroundColor: C.bad, width: 18, height: 18 }]} />
        </Marker>
      ) : null}
      {g.hidden && !exact && g.hidden.hint ? <Circle center={ll(g.hidden.hint)} radius={700} fillColor="rgba(194,65,59,0.16)" strokeColor="rgba(194,65,59,0.5)" /> : null}
      {me ? (
        <Marker coordinate={ll(me)} anchor={{ x: 0.5, y: 0.5 }} title="나">
          <View style={st.me} />
        </Marker>
      ) : null}
    </MapView>
  );
}

const st = StyleSheet.create({
  map: { height: '42%' },
  yarn: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: '#fff' },
  yarnRare: { width: 16, height: 16, borderRadius: 8 },
  me: { width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, borderWidth: 3, borderColor: '#fff' },
  bug: { width: 14, height: 14, backgroundColor: C.ink, transform: [{ rotate: '45deg' }], borderWidth: 1.5, borderColor: '#fff' },
});
