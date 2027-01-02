-- 로그인할 수 있는 ID 와 그 ID 가 조종하는 캐릭터
create table public.accounts (
  -- 대소문자를 가리지 않도록 소문자로만 저장한다
  login_id text primary key check (login_id = lower(btrim(login_id)) and login_id <> ''),
  character text not null check (character in ('boy', 'girl')),
  created_at timestamptz not null default now()
);

-- 정책을 만들지 않아 브라우저에서는 목록을 읽거나 고칠 수 없다
alter table public.accounts enable row level security;
revoke all on public.accounts from anon, authenticated;

-- 입력한 ID 가 있으면 조종할 캐릭터를, 없으면 null 을 돌려준다
create function public.login_with_id(input_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select character from public.accounts where login_id = lower(btrim(input_id));
$$;

revoke execute on function public.login_with_id(text) from public;
grant execute on function public.login_with_id(text) to anon, authenticated;
