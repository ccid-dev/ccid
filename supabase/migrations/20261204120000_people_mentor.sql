-- 구성원 그룹에 멘토(mentor)를 추가합니다. People 페이지에서 Advisory Board 바로 아래 "Mentors" 로 보입니다.
-- 그리고 자문위원(advisory_board)이던 이찬우 · 윤선빈을 멘토로 옮기고,
-- 전 자문위원(former_advisor)이던 이보람 · 이지연을 다시 자문위원으로 옮깁니다.

-- people.category 의 check 제약을 새 목록으로 바꿈
-- (처음 만들 때 이름 없이 걸린 제약이라, 이름을 찾아서 지움)
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.people'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) like '%category%'
  loop
    execute format('alter table public.people drop constraint %I', constraint_name);
  end loop;
end $$;

alter table public.people
  add constraint people_category_check check (
    category in ('director', 'advisory_board', 'mentor', 'former_advisor', 'researcher', 'intern', 'alumni')
  );

-- 이찬우 · 윤선빈: 자문위원 → 멘토
update public.people
set category = 'mentor'
where category = 'advisory_board'
  and (name_ko in ('이찬우', '윤선빈') or name_en in ('Chanwoo Lee', 'Seonbin Yun'));

-- 이보람 · 이지연: 전 자문위원 → 자문위원 (기존 자문위원 뒤에 이어서: 이보람 4, 이지연 5)
update public.people
set category = 'advisory_board', sort_order = 4
where category = 'former_advisor'
  and (name_ko = '이보람' or name_en = 'Boram Lee');

update public.people
set category = 'advisory_board', sort_order = 5
where category = 'former_advisor'
  and (name_ko = '이지연' or name_en = 'Jiyeon Lee');
