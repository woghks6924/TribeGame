import { supabase } from './server';

/**
 * 계정·크루 서버 연동. 화면은 이 함수들만 부르고 Supabase 를 직접 만지지 않는다.
 * 표와 권한 규칙은 supabase/migrations/001_accounts_crews.sql.
 * 실패하면 한국어 메시지를 담은 Error 를 던진다.
 */
export type Profile = { id: string; nickname: string; skin: string };
export type Crew = { id: string; name: string; logo_path: string | null; owner_id: string; invite_code: string };
export type Member = { user_id: string; role: 'owner' | 'member'; status: 'pending' | 'active'; nickname: string; skin: string };
export type MyCrew = { crew: Crew; members: Member[]; amOwner: boolean; logoUrl: string | null } | null;

const need = () => {
  if (!supabase) throw new Error('서버가 아직 연결되지 않았습니다.');
  return supabase;
};
const fail = (e: { message?: string } | null, fallback: string) => {
  if (e) throw new Error(e.message && /[가-힣]/.test(e.message) ? e.message : fallback);
};

export async function currentUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** 이메일로 6자리 코드를 보낸다(처음이면 가입). */
export async function sendLoginCode(email: string): Promise<void> {
  const { error } = await need().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  fail(error, '코드를 보내지 못했습니다. 이메일을 확인하세요.');
}
export async function verifyLoginCode(email: string, code: string): Promise<void> {
  const { error } = await need().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  fail(error, '코드가 맞지 않습니다.');
}
export async function signOut(): Promise<void> {
  await need().auth.signOut();
}

export async function myProfile(): Promise<Profile | null> {
  const id = await currentUserId();
  if (!id) return null;
  const { data, error } = await need().from('profiles').select('id, nickname, skin').eq('id', id).maybeSingle();
  fail(error, '프로필을 불러오지 못했습니다.');
  return data as Profile | null;
}
export async function updateProfile(patch: Partial<Pick<Profile, 'nickname' | 'skin'>>): Promise<void> {
  const id = await currentUserId();
  if (!id) throw new Error('로그인이 필요합니다.');
  const { error } = await need().from('profiles').update(patch).eq('id', id);
  fail(error, '프로필을 저장하지 못했습니다.');
}

/** 내가 들어가 있는(또는 신청한) 크루와 크루원 목록. 크루장이면 신청자까지 보인다. */
export async function myCrew(): Promise<MyCrew> {
  const id = await currentUserId();
  if (!id) return null;
  const sb = need();
  const { data: mine, error } = await sb.from('crew_members').select('crew_id, status').eq('user_id', id).order('status', { ascending: true });
  fail(error, '크루를 불러오지 못했습니다.');
  const row = (mine ?? []).find((m) => m.status === 'active') ?? (mine ?? [])[0];
  if (!row) return null;
  const { data: crew, error: e2 } = await sb.from('crews').select('id, name, logo_path, owner_id, invite_code').eq('id', row.crew_id).single();
  fail(e2, '크루를 불러오지 못했습니다.');
  const { data: rows, error: e3 } = await sb.from('crew_members').select('user_id, role, status, profiles(nickname, skin)').eq('crew_id', row.crew_id).order('created_at');
  fail(e3, '크루원을 불러오지 못했습니다.');
  const members: Member[] = (rows ?? []).map((r) => {
    const p = (Array.isArray(r.profiles) ? r.profiles[0] : r.profiles) as { nickname?: string; skin?: string } | null;
    return { user_id: r.user_id, role: r.role, status: r.status, nickname: p?.nickname ?? '러너', skin: p?.skin ?? 'base' };
  });
  const c = crew as Crew;
  return { crew: c, members, amOwner: c.owner_id === id, logoUrl: c.logo_path ? sb.storage.from('crew-logos').getPublicUrl(c.logo_path).data.publicUrl : null };
}

export async function createCrew(name: string): Promise<void> {
  const { error } = await need().rpc('create_crew', { crew_name: name.trim() });
  fail(error, '크루를 만들지 못했습니다.');
}
export async function requestJoin(code: string): Promise<string> {
  const { data, error } = await need().rpc('request_join', { code });
  fail(error, '가입 신청을 하지 못했습니다.');
  return (data as Crew).name;
}
export async function approve(crewId: string, userId: string): Promise<void> {
  const { error } = await need().from('crew_members').update({ status: 'active' }).eq('crew_id', crewId).eq('user_id', userId);
  fail(error, '승인하지 못했습니다. 이미 다른 크루에 들어간 사람일 수 있습니다.');
}
/** 거절(신청자)과 내보내기(크루원)는 같은 동작이다 */
export async function removeMember(crewId: string, userId: string): Promise<void> {
  const { error } = await need().from('crew_members').delete().eq('crew_id', crewId).eq('user_id', userId);
  fail(error, '처리하지 못했습니다.');
}
export async function leaveCrew(crewId: string): Promise<void> {
  const id = await currentUserId();
  if (!id) return;
  await removeMember(crewId, id);
}
export async function transferOwner(crewId: string, userId: string): Promise<void> {
  const { error } = await need().rpc('transfer_owner', { crew: crewId, new_owner: userId });
  fail(error, '크루장을 넘기지 못했습니다.');
}
export async function renewInvite(crewId: string): Promise<string> {
  const { data, error } = await need().rpc('renew_invite', { crew: crewId });
  fail(error, '초대 코드를 바꾸지 못했습니다.');
  return data as string;
}
export async function renameCrew(crewId: string, name: string): Promise<void> {
  const { error } = await need().from('crews').update({ name: name.trim() }).eq('id', crewId);
  fail(error, '이름을 바꾸지 못했습니다.');
}

/** 로고 올리기: 고른 사진(uri)을 받아 올리고 크루에 연결한다. */
export async function uploadLogo(crewId: string, uri: string, mime = 'image/jpeg'): Promise<void> {
  const sb = need();
  const body = await (await fetch(uri)).arrayBuffer();
  const path = `${crewId}/logo-${Date.now()}.${mime.includes('png') ? 'png' : 'jpg'}`;
  const { error } = await sb.storage.from('crew-logos').upload(path, body, { contentType: mime, upsert: false });
  fail(error, '로고를 올리지 못했습니다.');
  const { error: e2 } = await sb.from('crews').update({ logo_path: path }).eq('id', crewId);
  fail(e2, '로고를 연결하지 못했습니다.');
}
