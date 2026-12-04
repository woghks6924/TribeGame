import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase 연결. 주소와 공개(anon) 키는 .env.local 의 EXPO_PUBLIC_ 값에서 읽는다.
 * 둘 중 하나라도 없으면 null: 앱은 지금처럼 혼자 하는 모드(가짜 크루원)로 돈다.
 * service_role(비밀) 키는 앱에 절대 넣지 않는다.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabase: SupabaseClient | null = url && anon ? createClient(url, anon, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }) : null;
export const serverReady = () => supabase !== null;
