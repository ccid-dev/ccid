"use client";

import classNames from "classnames";
import { useEffect, useRef, useState } from "react";
import { type CropArea, cropBox } from "@repo/blocks";

/**
 * 카드 이미지 위에 겹쳐 놓는 소리 없는 영상. 부모 상자(position: relative)를 꽉 채웁니다.
 * - isPlaying 일 때만 재생하고, 아니면 그 장면에서 멈춥니다. (다시 켜지면 이어서)
 * - 재생이 시작된 뒤에 나타나므로, 받는 동안이나 자동 재생이 막힌 때(아이폰 저전력 모드 등)는 아래 이미지가 그대로 보입니다.
 */
export function CardVideo({
  src,
  crop = null,
  isPlaying,
  isPreloading = false,
}: {
  src: string;
  /** 이미지와 같은 자리를 보여 주도록, 이미지의 크롭 */
  crop?: CropArea | null;
  isPlaying: boolean;
  /** 곧 재생할 차례라 미리 받아 둘지 (아니면 재생할 때 받음) */
  isPreloading?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!isPlaying) {
      video.pause();
      return;
    }
    // 서버가 만든 화면에는 muted 가 빠질 수 있어 재생 전에 한 번 더 (소리 없는 영상만 자동 재생됨)
    video.muted = true;
    video.play().catch(() => {});
  }, [isPlaying]);

  return (
    <video
      ref={ref}
      src={src}
      muted
      playsInline
      loop
      disablePictureInPicture
      preload={isPlaying || isPreloading ? "auto" : "none"}
      aria-hidden
      tabIndex={-1}
      onPlaying={() => setIsShown(true)}
      onError={() => setIsShown(false)}
      style={crop ? cropBox(crop) : undefined}
      className={classNames(
        "pointer-events-none absolute",
        crop ? "max-w-none" : "inset-0 size-full object-cover",
        "transition-opacity duration-500",
        isShown ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
