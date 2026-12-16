import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export async function ensureGuestSession(): Promise<{ userId: string | null; isAnonymous: boolean }> {
  if (!supabase) {
    return { userId: null, isAnonymous: true };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user) {
    return {
      userId: sessionData.session.user.id,
      isAnonymous: Boolean(sessionData.session.user.is_anonymous),
    };
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    return { userId: null, isAnonymous: true };
  }
  return {
    userId: data.user.id,
    isAnonymous: Boolean(data.user.is_anonymous ?? true),
  };
}

export async function linkGoogleAccount(): Promise<{ ok: boolean; message?: string }> {
  if (!supabase) {
    return { ok: false, message: 'Supabase not configured' };
  }
  const { error } = await supabase.auth.linkIdentity({ provider: 'google' });
  if (error) {
    return { ok: false, message: error.message };
  }
  return { ok: true };
}
