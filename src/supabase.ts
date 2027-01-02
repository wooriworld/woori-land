import type { SupabaseClient } from '@supabase/supabase-js';

const env = import.meta.env as Partial<Record<string, string>>;
const url = env.QCLI_SUPABASE_URL;
const key = env.QCLI_SUPABASE_KEY;

let client: Promise<SupabaseClient> | undefined;

/** 설정이 없으면 undefined */
export function getSupabase() {
  if (!url || !key) return undefined;
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { persistSession: false } }),
  );
  return client;
}
