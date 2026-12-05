-- 자문위원(advisory_board)으로 옮겼던 이보람 · 이지연을 다시 전 자문위원(former_advisor)으로 되돌립니다.
-- 정렬 순서도 처음 자리로 (전 자문위원 맨 앞: 이보람 0, 이지연 1)

update public.people
set category = 'former_advisor', sort_order = 0
where category = 'advisory_board'
  and (name_ko = '이보람' or name_en = 'Boram Lee');

update public.people
set category = 'former_advisor', sort_order = 1
where category = 'advisory_board'
  and (name_ko = '이지연' or name_en = 'Jiyeon Lee');
