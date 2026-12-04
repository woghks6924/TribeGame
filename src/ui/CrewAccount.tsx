import { useCallback, useEffect, useState } from 'react';
import { Image, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { AvatarSkin } from '../assets-spec/spec';
import { serverReady } from '../services/server';
import { approve, createCrew, currentUserId, leaveCrew, myCrew, removeMember, renewInvite, requestJoin, sendLoginCode, signOut, transferOwner, updateProfile, uploadLogo, verifyLoginCode } from '../services/crewService';
import type { MyCrew } from '../services/crewService';
import { useStore } from '../state/store';
import { Btn, Card, Frame, H, Icon, Pill, Sub, s } from './bits';
import { CHAR_PORTRAIT } from './images';
import { C } from './theme';

/**
 * 크루 탭 맨 위: 로그인과 내 크루 관리. 서버(.env.local 의 Supabase 주소)가 없으면 안내만 보여준다.
 * 크루장: 로고·초대 코드·가입 승인/거절·내보내기·크루장 넘기기. 크루원: 나가기.
 */
export function CrewAccount() {
  const skin = useStore((st) => st.skin);
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [crew, setCrew] = useState<MyCrew>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    if (!serverReady()) return;
    try {
      const id = await currentUserId();
      setUid(id);
      setCrew(id ? await myCrew() : null);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);

  /** 서버 작업 하나를 돌리고 화면을 새로 읽는다 */
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      if (ok) setMsg(ok);
      await reload();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!serverReady()) {
    return (
      <Card>
        <View style={[s.row, { gap: 12 }]}>
          <Icon name="flag" size={44} />
          <View style={{ flex: 1 }}>
            <H>크루 서버 연결 전</H>
            <Sub>지금은 가상의 크루원과 함께하는 연습 모드입니다. 서버를 연결하면 가입하고 실제 크루를 만들 수 있습니다.</Sub>
          </View>
        </View>
      </Card>
    );
  }
  if (uid === undefined) return null;
  if (!uid) return <Login busy={busy} msg={msg} run={run} />;
  if (!crew) return <NoCrew busy={busy} msg={msg} run={run} skin={skin} />;

  const { crew: c, members, amOwner, logoUrl } = crew;
  const me = members.find((m) => m.user_id === uid);
  const active = members.filter((m) => m.status === 'active');
  const pending = members.filter((m) => m.status === 'pending');

  if (me?.status === 'pending') {
    return (
      <Card>
        <H>{c.name} 가입 신청 중</H>
        <Sub>크루장이 승인하면 크루원이 됩니다.</Sub>
        {msg ? <Text style={st.msg}>{msg}</Text> : null}
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Btn small ghost label="새로고침" disabled={busy} onPress={() => run(async () => {})} />
          </View>
          <View style={{ flex: 1 }}>
            <Btn small ghost label="신청 취소" disabled={busy} onPress={() => run(() => leaveCrew(c.id))} />
          </View>
        </View>
      </Card>
    );
  }

  const pickLogo = () =>
    run(async () => {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (r.canceled || !r.assets[0]) return;
      await uploadLogo(c.id, r.assets[0].uri, r.assets[0].mimeType ?? 'image/jpeg');
    }, '로고를 바꿨습니다.');

  return (
    <Card>
      <View style={[s.row, { gap: 12 }]}>
        <View style={st.logo}>{logoUrl ? <Image source={{ uri: logoUrl }} style={{ width: '100%', height: '100%' }} /> : <Icon name="flag" size={44} />}</View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={st.crewName}>{c.name}</Text>
          <Text style={s.sub}>
            크루원 {active.length}명{amOwner ? ' · 내가 크루장' : ''}
          </Text>
        </View>
        {amOwner ? <Btn small ghost label="로고" disabled={busy} onPress={pickLogo} /> : null}
      </View>

      <View style={st.code}>
        <View style={{ flex: 1 }}>
          <Text style={s.sub}>초대 코드</Text>
          <Text style={st.codeText}>{c.invite_code}</Text>
        </View>
        <Btn small label="공유" onPress={() => Share.share({ message: `TRI.BE Race 에서 ${c.name} 크루에 들어오세요. 초대 코드: ${c.invite_code}` })} />
        {amOwner ? <Btn small ghost label="새 코드" disabled={busy} onPress={() => run(() => renewInvite(c.id), '초대 코드를 바꿨습니다.')} /> : null}
      </View>

      {amOwner && pending.length ? (
        <View style={{ gap: 6 }}>
          <View style={s.row}>
            <H>가입 신청</H>
            <Pill tone="gold" label={`${pending.length}`} />
          </View>
          {pending.map((m) => (
            <View key={m.user_id} style={st.member}>
              <Frame source={CHAR_PORTRAIT[(m.skin as AvatarSkin) in CHAR_PORTRAIT ? (m.skin as AvatarSkin) : 'base']} size={40} />
              <Text style={st.mName}>{m.nickname}</Text>
              <Btn small tone="green" label="승인" disabled={busy} onPress={() => run(() => approve(c.id, m.user_id), `${m.nickname} 님을 승인했습니다.`)} />
              <Btn small ghost label="거절" disabled={busy} onPress={() => run(() => removeMember(c.id, m.user_id))} />
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ gap: 6 }}>
        <H>크루원</H>
        {active.map((m) => (
          <View key={m.user_id} style={st.member}>
            <Frame source={CHAR_PORTRAIT[(m.skin as AvatarSkin) in CHAR_PORTRAIT ? (m.skin as AvatarSkin) : 'base']} size={40} color={m.role === 'owner' ? C.gold : C.shade} />
            <Text style={st.mName}>
              {m.nickname}
              {m.user_id === uid ? ' (나)' : ''}
            </Text>
            {m.role === 'owner' ? <Pill tone="gold" label="크루장" /> : null}
            {amOwner && m.role !== 'owner' ? (
              <>
                <Btn small ghost label="크루장으로" disabled={busy} onPress={() => run(() => transferOwner(c.id, m.user_id), `${m.nickname} 님이 크루장이 됐습니다.`)} />
                <Btn small ghost label="내보내기" disabled={busy} onPress={() => run(() => removeMember(c.id, m.user_id))} />
              </>
            ) : null}
          </View>
        ))}
      </View>

      {msg ? <Text style={st.msg}>{msg}</Text> : null}
      <View style={s.row}>
        {!amOwner ? (
          <View style={{ flex: 1 }}>
            <Btn small ghost label="크루 나가기" disabled={busy} onPress={() => run(() => leaveCrew(c.id))} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Btn small ghost label="로그아웃" disabled={busy} onPress={() => run(signOut)} />
        </View>
      </View>
    </Card>
  );
}

type RunFn = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;

function Login({ busy, msg, run }: { busy: boolean; msg: string; run: RunFn }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <Card>
      <H>로그인</H>
      <Sub>이메일로 받은 6자리 코드로 들어갑니다. 처음이면 가입됩니다.</Sub>
      <TextInput style={st.input} placeholder="이메일" placeholderTextColor={C.mute} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} editable={!sent} />
      {sent ? <TextInput style={st.input} placeholder="6자리 코드" placeholderTextColor={C.mute} keyboardType="number-pad" value={code} onChangeText={setCode} maxLength={6} /> : null}
      {msg ? <Text style={st.msg}>{msg}</Text> : null}
      {sent ? (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Btn small ghost label="다시 보내기" disabled={busy} onPress={() => run(() => sendLoginCode(email), '코드를 다시 보냈습니다.')} />
          </View>
          <View style={{ flex: 1 }}>
            <Btn small label="들어가기" disabled={busy || code.length < 6} onPress={() => run(() => verifyLoginCode(email, code))} />
          </View>
        </View>
      ) : (
        <Btn label="코드 받기" disabled={busy || !email.includes('@')} onPress={() => run(async () => { await sendLoginCode(email); setSent(true); }, '메일로 코드를 보냈습니다.')} />
      )}
    </Card>
  );
}

function NoCrew({ busy, msg, run, skin }: { busy: boolean; msg: string; run: RunFn; skin: AvatarSkin }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [nick, setNick] = useState('');
  return (
    <Card>
      <H>크루에 들어갑니다</H>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput style={[st.input, { flex: 1 }]} placeholder="내 닉네임 (크루원에게 보임)" placeholderTextColor={C.mute} value={nick} onChangeText={setNick} maxLength={16} />
        <Btn small ghost label="저장" disabled={busy || !nick.trim()} onPress={() => run(() => updateProfile({ nickname: nick.trim(), skin }), '닉네임을 저장했습니다.')} />
      </View>
      <Sub>초대 코드가 있으면 가입 신청을 하고, 크루장이라면 새 크루를 만듭니다.</Sub>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput style={[st.input, { flex: 1 }]} placeholder="초대 코드 6자리" placeholderTextColor={C.mute} autoCapitalize="characters" value={code} onChangeText={setCode} maxLength={6} />
        <Btn small label="신청" disabled={busy || code.trim().length < 6} onPress={() => run(async () => { const n = await requestJoin(code); return n; }, '가입 신청을 보냈습니다. 크루장이 승인하면 들어갑니다.')} />
      </View>
      <View style={[s.row, { gap: 8 }]}>
        <TextInput style={[st.input, { flex: 1 }]} placeholder="새 크루 이름 (2~20자)" placeholderTextColor={C.mute} value={name} onChangeText={setName} maxLength={20} />
        <Btn small tone="gold" label="만들기" disabled={busy || name.trim().length < 2} onPress={() => run(() => createCrew(name), '크루를 만들었습니다. 초대 코드를 공유하세요.')} />
      </View>
      {msg ? <Text style={st.msg}>{msg}</Text> : null}
      <Btn small ghost label="로그아웃" disabled={busy} onPress={() => run(signOut)} />
    </Card>
  );
}

const st = StyleSheet.create({
  logo: { width: 64, height: 64, borderRadius: 18, overflow: 'hidden', borderWidth: 3, borderColor: C.accent, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' },
  crewName: { fontSize: 20, fontWeight: '900', color: C.ink },
  code: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.cream, borderRadius: 14, padding: 10 },
  codeText: { fontSize: 22, fontWeight: '900', color: C.ink, letterSpacing: 3 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 6 },
  mName: { flex: 1, fontSize: 14, fontWeight: '800', color: C.ink },
  input: { borderWidth: 2, borderColor: C.shade, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 12, minHeight: 44, fontSize: 15, color: C.ink },
  msg: { fontSize: 13, fontWeight: '700', color: C.accentDark },
});
