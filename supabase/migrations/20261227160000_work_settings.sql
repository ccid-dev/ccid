-- ══════════════════════════════════════════════
-- 진행 현황(/work) 설정: 비밀번호 · 운영 시트 연결
--
-- 메인테이너가 admin "Work Page" 에서 넣고, Edge Function `work` 만 읽습니다.
-- 비밀 값(비밀번호 해시 · 시트 비밀 문자열)은 넣을 수만 있고, 로그인한 관리자도 다시 읽을 수 없습니다.
-- ══════════════════════════════════════════════

create table public.work_settings (
  id smallint primary key default 1 check (id = 1),               -- 한 줄만 씀
  password_hash text not null default '',                          -- pbkdf2$반복$salt$hash
  bridge_url text not null default '',                             -- 시트를 읽는 Apps Script 웹앱 주소
  bridge_secret text not null default '',
  has_password boolean generated always as (password_hash <> '') stored,
  has_bridge boolean generated always as (bridge_url <> '' and bridge_secret <> '') stored,
  snapshot jsonb,                                                  -- 마지막으로 읽은 프로젝트 (화면에 쓰는 칸만)
  snapshot_at timestamptz,
  tries_day date,                                                  -- 비밀번호 시도 횟수 (한국 시간 하루)
  tries integer not null default 0,
  updated_at timestamptz not null default now()                    -- 설정을 바꾼 시각
);

alter table public.work_settings enable row level security;

-- 칸마다 권한을 따로 줍니다: 상태는 읽기, 비밀 값은 쓰기만
revoke all on public.work_settings from anon, authenticated;
grant select (id, has_password, has_bridge, snapshot_at, updated_at) on public.work_settings to authenticated;
grant update (password_hash, bridge_url, bridge_secret, snapshot_at, updated_at) on public.work_settings to authenticated;
grant select, update on public.work_settings to service_role;

create policy "메인테이너 읽기" on public.work_settings
  for select to authenticated using ((select public.is_master()));
create policy "메인테이너 수정" on public.work_settings
  for update to authenticated
  using ((select public.is_master()))
  with check ((select public.is_master()));

insert into public.work_settings (id) values (1);

-- 비밀번호를 한 번 시도한 것으로 세고, 오늘 한도(300번) 안이면 true.
-- 여러 요청이 한꺼번에 와도 빠짐없이 세도록 DB 에서 한 번에 처리합니다.
create function public.work_count_try()
returns boolean
language sql
set search_path = ''
as $$
  update public.work_settings
  set tries = case when tries_day = (now() at time zone 'Asia/Seoul')::date then tries + 1 else 1 end,
      tries_day = (now() at time zone 'Asia/Seoul')::date
  where id = 1
  returning tries <= 300;
$$;

revoke execute on function public.work_count_try() from public, anon, authenticated;
grant execute on function public.work_count_try() to service_role;
