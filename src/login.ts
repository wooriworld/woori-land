import { findCharacter } from '@/game/player/characters';
import { getSupabase } from '@/supabase';

export interface Session {
  loginId: string;
  /** 조종하는 캐릭터의 ID */
  character: string;
}

/** accounts 테이블에 있는 ID 인지 확인한다. 없는 ID 면 undefined, 확인하지 못하면 예외 */
export async function authenticate(input: string): Promise<Session | undefined> {
  const loginId = input.trim().toLowerCase();
  if (!loginId) return undefined;

  const supabase = await getSupabase();
  if (!supabase) {
    // 개발할 때는 Supabase 없이도 캐릭터 이름으로 들어갈 수 있다
    const character = import.meta.env.DEV ? findCharacter(loginId) : undefined;
    if (!character && !import.meta.env.DEV) throw new Error('Supabase 설정이 없습니다');
    return character && { loginId, character: character.id };
  }

  const { data, error } = await supabase.rpc('login_with_id', { input_id: loginId });
  if (error) throw new Error(error.message);
  const character = typeof data === 'string' ? findCharacter(data) : undefined;
  return character && { loginId, character: character.id };
}
