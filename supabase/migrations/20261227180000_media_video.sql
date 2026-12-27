-- 이미지 저장소에 영상(MP4)도 올릴 수 있게 허용
--
-- - 리서치 분야 히어로에 쓰는 짧은 영상 (소리 없음 · H.264). 크기 제한은 이미지와 같은 10MB
-- - DB 에는 정지 화면(포스터) 이미지 키 뒤에 영상 키를 붙여 적습니다.
--   예: "themes/3f2a….webp#video=themes/9c1b….mp4" (packages/blocks/src/site/crop.ts 의 splitMedia)

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4'
]
where id = 'media';
