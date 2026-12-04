import { Modal, Text, View } from 'react-native';
import { YARN } from '../game';
import type { RunReport, YarnColor } from '../game';
import { Btn, KV, YarnCount, s } from './bits';
import { C } from './theme';

const TIER_NOTE: Record<RunReport['tier'], string> = {
  outdoor: '야외 러닝: 경로 위의 실을 줍고 지도에 길이 남습니다.',
  indoor: '실내 러닝: 거리는 그대로 인정하고 흰 실을 받습니다.',
  other: '다른 운동: 시간으로 환산하고 흰 실을 받습니다.',
};

export function SummaryModal({ report, onClose, onCard }: { report: RunReport | null; onClose: () => void; onCard?: () => void }) {
  if (!report) return null;
  const w = report.workout;
  const colors = Object.keys(report.yarn) as YarnColor[];
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <View style={s.sheetBack}>
        <View style={s.sheet}>
          <Text style={s.sheetTitle}>
            {w.label} {w.kind === 'run' ? `${w.distanceKm}km` : `${w.durationMin}분`}
          </Text>
          <Text style={s.sub}>{TIER_NOTE[report.tier]}</Text>
          <View>
            <View style={{ backgroundColor: C.cream, borderRadius: 16, padding: 12, gap: 8, alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.mute }}>얻은 실</Text>
              {colors.length ? (
                <View style={[s.wrap, { justifyContent: 'center' }]}>
                  {colors.map((k) => (
                    <YarnCount key={k} color={k} n={report.yarn[k] ?? 0} size={36} />
                  ))}
                </View>
              ) : (
                <Text style={s.sub}>이번에는 없습니다</Text>
              )}
            </View>
            {report.pinBonus ? <KV k="찜한 곳 보너스" v={`${YARN[report.pinBonus].name} 1`} /> : null}
            {report.battles.map((b) => (
              <KV key={b.monster.id} k={(b.monster.hidden ? '히든 ' : '') + b.monster.name} v={b.win ? '승리' : `도망. 체력 ${b.hpLeft} 남음`} />
            ))}
            {report.support ? <KV k="히든 원격 지원" v={`${report.support.dmg}타${report.support.killed ? '. 처치해서 금실 1' : ''}`} /> : null}
            {report.shelters ? <KV k="들른 쉼터" v={`${report.shelters}곳`} /> : null}
            <KV k="경험치" v={`+${report.xp}${report.levelUps ? ` (레벨 ${report.level})` : ''}`} />
            <KV k="연속" v={`${report.streak}일`} />
            {report.questGold ? <KV k="크루 퀘스트" v="달성. 금실 1" /> : null}
          </View>
          <View style={s.row}>
            {onCard ? (
              <View style={{ flex: 1 }}>
                <Btn ghost label="인증 카드" onPress={onCard} />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Btn tone="gold" label="받기" onPress={onClose} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
