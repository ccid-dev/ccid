"use client";

import classNames from "classnames";
import { useInView, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { IS_AGENT_VISIBLE } from "@/constants";

/** 이미지 한 장이 머무는 시간 (다 나타난 뒤부터 다음 디졸브가 시작될 때까지) */
const IMAGE_MS = 3800;
/** 저절로 넘어갈 때 디졸브 길이. 영상은 끝나기 이만큼 전에 디졸브를 시작해서, 끝나는 순간 다음 장면이 다 나타나 있음 */
const DISSOLVE_MS = 1200;
/** 손으로 넘길 때는 바로 반응하게 짧게 */
const MANUAL_DISSOLVE_MS = 600;
/** 영상이 이 시간 안에 시작되지 않으면 (느린 인터넷) 기다리지 않고 다음으로 */
const VIDEO_WAIT_MS = 10000;
/** 넘길 때를 확인하는 간격 */
const TICK_MS = 100;
/** 이만큼(px) 옆으로 밀면 넘김 */
const SWIPE_PX = 40;

/**
 * 천천히 확대 · 이동(drift)하는 이미지의 처음 → 끝 위치. 순서대로 돌려 써서 같은 움직임이 이어지지 않게 함
 * 가장자리가 비지 않게, 옆으로 옮길 때는 확대로 생긴 여유(양쪽 (배율-1)/2)보다 작게
 */
const DRIFTS = [
  { from: "scale(1)", to: "scale(1.06)" },
  {
    from: "scale(1.06) translateX(1.6%)",
    to: "scale(1.06) translateX(-1.6%)",
  },
  { from: "scale(1.07)", to: "scale(1.01)" },
  {
    from: "scale(1.06) translateX(-1.6%)",
    to: "scale(1.06) translateX(1.6%)",
  },
];
/** 확대 · 이동 길이: 나타나기 시작해서 다음 장면에 완전히 덮일 때까지 */
const DRIFT_MS = DISSOLVE_MS + IMAGE_MS + DISSOLVE_MS;

/** 분야 번호 → 이미지 아래 그라데이션 색. 지금은 모든 분야가 진보라(#24202e, 이전 푸터 색) — 분야 색으로 되돌릴 땐 from-theme-NN/90 (클래스는 통째로 적어야 Tailwind 가 만들어 줍니다) */
const GRADIENT: Record<number, string> = {
  1: "from-[#24202e]/90",
  2: "from-[#24202e]/90",
  3: "from-[#24202e]/90",
  4: "from-[#24202e]/90",
};

const twoDigits = (n: number) => String(n).padStart(2, "0");

type HeroMedia = {
  /** 이미지 주소. 영상이면 재생 전에 보여 줄 정지 화면 */
  image: string;
  /** 영상 주소 (이미지면 null) */
  video: string | null;
  /** 아주 천천히 확대 · 이동할지 (이미지만) */
  drift: boolean;
};

/** active: 지금 장면(맨 위) · leaving: 디졸브가 끝날 때까지 뒤에 남는 앞 장면 · waiting: 미리 받아 두는 다음 · 이전 장면 */
type LayerState = "active" | "leaving" | "waiting";

/** 겹쳐 놓인 장면 하나: 이미지, 또는 정지 화면 위에 올린 소리 없는 영상 */
function HeroLayer({
  media,
  order,
  alt,
  state,
  dissolveMs,
  isRunning,
  isNext,
  isOnly,
  onDone,
}: {
  media: HeroMedia;
  /** 몇 번째 장면인지 (확대 · 이동 방향을 고름) */
  order: number;
  alt: string;
  state: LayerState;
  /** 이 장면이 나타나는 디졸브 길이 (0 이면 바로) */
  dissolveMs: number;
  /** 재생 · 자동 넘김을 하는 중인지 (히어로가 화면 밖이면 멈춤) */
  isRunning: boolean;
  /** 바로 다음 차례라 영상까지 미리 받아 둘지 */
  isNext: boolean;
  /** 장면이 하나뿐이라 넘어갈 곳이 없음 (영상이면 되풀이) */
  isOnly: boolean;
  /** 머무는 시간이 지나 넘길 때가 됨 (넘어갈 때까지 TICK_MS 마다 다시 부름) */
  onDone: () => void;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isReady, setIsReady] = useState(false);
  /** 브라우저가 자동 재생을 막음 (아이폰 저전력 모드 등) · 영상 오류 → 정지 화면을 이미지처럼 보여 줌 */
  const [isBlocked, setIsBlocked] = useState(false);
  const done = useEffectEvent(onDone);

  // 처음 장면부터: 나타날 때 · 다 사라진 뒤에 되감기 (사라지는 동안은 마지막 움직임을 그대로 이어감)
  useEffect(() => {
    const video = videoRef.current;
    if (video && state !== "leaving" && video.currentTime > 0)
      video.currentTime = 0;
  }, [state]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (state === "waiting" || !isRunning) {
      video.pause();
      return;
    }
    // 끝난 영상에 play() 를 부르면 처음부터 다시 돌므로, 끝났으면 마지막 화면 그대로 둠
    if (video.ended) return;
    // 서버가 만든 화면에는 muted 가 빠질 수 있어 재생 전에 한 번 더 (소리 없는 영상만 자동 재생됨)
    video.muted = true;
    video.play().catch((error: DOMException) => {
      if (error.name !== "AbortError") setIsBlocked(true);
    });
  }, [state, isRunning]);

  // 넘길 때 확인: 이미지는 다 나타난 뒤 3.8초, 영상은 끝나기 디졸브 길이만큼 전
  useEffect(() => {
    if (state !== "active" || !isRunning) return;
    let shownAt = performance.now() + dissolveMs;
    const timer = window.setInterval(() => {
      const video = isBlocked ? null : videoRef.current;
      const now = performance.now();
      if (video && video.currentTime > 0) {
        const lead = (DISSOLVE_MS + TICK_MS) / 1000;
        if (video.ended || video.currentTime >= video.duration - lead) done();
        return;
      }
      // 이미지를 아직 못 받았으면 보이기 시작한 때부터 셈
      if (!video && imageRef.current?.complete === false) shownAt = now;
      if (now - shownAt >= (video ? VIDEO_WAIT_MS : IMAGE_MS)) done();
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [state, isRunning, isBlocked, dissolveMs]);

  const isDissolving = state === "active" && dissolveMs > 0;
  // 사라지는 동안에도 계속 움직이고, 다 덮인 뒤에 처음 자리로
  const drift =
    media.drift && state !== "waiting" ? DRIFTS[order % DRIFTS.length] : null;

  return (
    <div
      aria-hidden={state !== "active"}
      data-next-layer={isNext && state === "waiting" ? "" : undefined}
      style={
        isDissolving ? { animationDuration: `${dissolveMs}ms` } : undefined
      }
      className={classNames(
        "absolute inset-0",
        {
          "z-2": state === "active",
          "z-1": state === "leaving",
          "z-0 opacity-0": state === "waiting",
        },
        { "animate-dissolve": isDissolving },
      )}
    >
      <img
        ref={imageRef}
        src={media.image}
        alt={state === "active" ? alt : ""}
        // 맨 위에 보이는 이미지라 먼저 받게 함
        fetchPriority={state === "active" ? "high" : "auto"}
        decoding="async"
        draggable={false}
        style={
          drift
            ? ({
                "--drift-from": drift.from,
                "--drift-to": drift.to,
                animationDuration: `${DRIFT_MS}ms`,
                animationPlayState: isRunning ? "running" : "paused",
              } as CSSProperties)
            : undefined
        }
        className={classNames("size-full object-cover", {
          "animate-drift will-change-transform motion-reduce:animate-none":
            drift,
        })}
      />
      {media.video ? (
        <video
          ref={(video) => {
            videoRef.current = video;
            // 이미 받아 둔(캐시) 영상은 onLoadedData 가 먼저 지나갈 수 있어서 붙는 순간 확인
            if (video && video.readyState >= 2) setIsReady(true);
          }}
          src={media.video}
          muted
          playsInline
          loop={isOnly}
          disablePictureInPicture
          preload={state === "active" || isNext ? "auto" : "none"}
          aria-hidden
          tabIndex={-1}
          onLoadedData={() => setIsReady(true)}
          onError={() => setIsBlocked(true)}
          className={classNames(
            "size-full",
            "pointer-events-none absolute inset-0 object-cover",
            "transition-opacity duration-500",
            isReady && !isBlocked ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </div>
  );
}

/**
 * 리서치 상세 맨 위 히어로: 화면 끝까지 닿는 큰 이미지 · 영상. (Figma 비율 1440:912, 단 높이는 화면 높이(svh)를 넘지 않고 넘치는 부분은 잘림 — object-cover)
 * - 위에는 제목 · 세부 분야 글을 두지 않음 (제목은 아래 본문 머리말에). 여러 장이면 아래에 옅은 그라데이션 + 이전 · 다음
 * - 장면은 디졸브로 넘어갑니다: 새 장면이 앞 장면 위로 서서히 나타나고, 다 나타나면 앞 장면을 치움
 * - 자동 넘김: 이미지는 3.8초 뒤, 영상은 영상 길이만큼 뒤. 영상은 되풀이하지 않고, 끝나는 순간 다음 장면이 다 나타나 있게 조금 먼저 디졸브를 시작함
 *   마지막 장 다음은 첫 장. 화면이 커서 마우스가 늘 올라가 있으므로 마우스를 올려도 멈추지 않음 · 히어로가 화면 밖이면 멈춤
 * - drift 를 켠 이미지는 머무는 동안 아주 천천히 확대 · 이동함 (admin 분야 편집의 "움직임")
 * - 손으로: 드래그 · 스와이프 · 트랙패드 가로 스크롤(휠) · ← → 키 · 오른쪽 아래 이전 · 01 / 06 · 다음 (끝에서는 처음으로 돌아감 · 세로 스크롤은 페이지에 양보)
 * - 받는 양을 줄이려고 지금 장면과 앞뒤 장면만 그림
 * - 움직임 줄이기 설정이면 자동 넘김 · 디졸브 · 확대 · 영상 없이 정지 화면만 (손으로는 그대로 넘김)
 * - 헤더는 이미지 위에 겹치고, 위쪽에 진보라 그라데이션을 깔아 헤더 글자를 흰색으로 바꿈 (data-header-tone="dark")
 */
export function ResearchHero({
  media,
  alt,
  number,
  label,
  prevLabel,
  nextLabel,
}: {
  media: HeroMedia[];
  alt: string;
  /** 분야 번호 (그라데이션 색) */
  number: number;
  /** 이미지 묶음 이름 (스크린리더용) */
  label: string;
  prevLabel: string;
  nextLabel: string;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const isInView = useInView(rootRef, { amount: 0.2 });
  const reduce = useReducedMotion();
  const count = media.length;
  const [{ index, leaving, dissolveMs }, setSlide] = useState<{
    index: number;
    /** 디졸브하는 동안 뒤에 남아 있는 앞 장면 */
    leaving: number | null;
    dissolveMs: number;
  }>({ index: 0, leaving: null, dissolveMs: 0 });
  const next = (index + 1) % count;
  const prev = (index - 1 + count) % count;

  const go = useCallback(
    (to: number, ms: number) =>
      setSlide((current) =>
        current.index === to
          ? current
          : {
              index: to,
              leaving: reduce ? null : current.index,
              dissolveMs: reduce ? 0 : ms,
            },
      ),
    [reduce],
  );
  const step = useCallback(
    (by: -1 | 1) => go(by === 1 ? next : prev, MANUAL_DISSOLVE_MS),
    [go, next, prev],
  );
  const onStep = useEffectEvent(step);

  // 디졸브가 끝나면 앞 장면 치우기
  useEffect(() => {
    if (leaving === null) return;
    const timer = window.setTimeout(
      () => setSlide((current) => ({ ...current, leaving: null })),
      dissolveMs,
    );
    return () => window.clearTimeout(timer);
  }, [index, leaving, dissolveMs]);

  // ← → 키 (히어로가 보일 때만 · 글 입력 중이거나 다른 키와 함께 누르면 무시)
  useEffect(() => {
    if (!isInView || count < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, [contenteditable='true']")
      )
        return;
      onStep(event.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isInView, count]);

  // 트랙패드 가로 스크롤: 한 번 밀 때 한 장. 세로 스크롤은 페이지에 양보
  // (React 의 onWheel 은 preventDefault 를 못 해서 직접 붙임)
  const isFirst = index === 0;
  useEffect(() => {
    const root = rootRef.current;
    if (!root || count < 2) return;
    let moved = 0;
    let isDone = false;
    let idle = 0;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      // 첫 장에서 이전 쪽으로 밀면 브라우저의 "뒤로 가기"에 양보
      if (isFirst && event.deltaX < 0 && !isDone) return;
      event.preventDefault();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        moved = 0;
        isDone = false;
      }, 120);
      if (isDone) return;
      moved += event.deltaX;
      if (Math.abs(moved) < SWIPE_PX) return;
      isDone = true;
      onStep(moved > 0 ? 1 : -1);
    };
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.clearTimeout(idle);
      root.removeEventListener("wheel", onWheel);
    };
  }, [count, isFirst]);

  // 드래그 · 스와이프
  const dragFrom = useRef<{ x: number; y: number } | null>(null);
  const onPointerUp = (event: PointerEvent) => {
    const from = dragFrom.current;
    dragFrom.current = null;
    if (!from || count < 2) return;
    const x = event.clientX - from.x;
    const y = event.clientY - from.y;
    if (Math.abs(x) >= SWIPE_PX && Math.abs(x) > Math.abs(y))
      step(x < 0 ? 1 : -1);
  };

  const arrow = (by: -1 | 1) => (
    <button
      type="button"
      aria-label={by === -1 ? prevLabel : nextLabel}
      onClick={() => step(by)}
      className={classNames(
        "group size-10",
        "flex items-center justify-center",
        "rounded-full bg-[#ebebeb]/60 text-black backdrop-blur transition duration-300 hover:bg-white active:bg-white",
        "font-neuehaas",
      )}
    >
      <span
        aria-hidden
        className={classNames(
          "transition-transform duration-300",
          by === -1
            ? "group-hover:-translate-x-0.5 group-active:-translate-x-0.5"
            : "group-hover:translate-x-0.5 group-active:translate-x-0.5",
        )}
      >
        {by === -1 ? "←" : "→"}
      </span>
    </button>
  );

  return (
    <section
      ref={rootRef}
      aria-label={label}
      // 헤더가 이 히어로 위에 있는 동안 흰 글자 · 본문(밝은 바탕)으로 넘어가면 원래 색으로 (HeaderTone)
      data-header-tone="dark"
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        dragFrom.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragFrom.current = null;
      }}
      className={classNames(
        "h-[62svh] min-h-96 md:h-[min(calc(100vw*912/1440),100svh)]",
        "relative isolate overflow-hidden",
        "bg-sheet",
        // 가로로 미는 손짓만 받고 세로 스크롤은 페이지로
        "touch-pan-y select-none",
        { "cursor-grab active:cursor-grabbing": count > 1 },
      )}
    >
      {media.map((item, i) => {
        // 멀리 있는 장면은 그리지 않음 (이미지 · 영상을 한꺼번에 받지 않게)
        if (i !== index && i !== leaving && i !== next && i !== prev)
          return null;
        return (
          <HeroLayer
            key={item.video ?? item.image}
            // 움직임 줄이기 설정이면 영상 대신 정지 화면
            media={reduce ? { ...item, video: null, drift: false } : item}
            order={i}
            alt={alt}
            state={
              i === index ? "active" : i === leaving ? "leaving" : "waiting"
            }
            dissolveMs={dissolveMs}
            isRunning={isInView && !reduce}
            isNext={i === next}
            isOnly={count === 1}
            onDone={() => {
              if (count === 1) return;
              // 다음 장면을 아직 못 받았으면 빈 화면으로 넘어가지 않고 기다림
              const image = rootRef.current?.querySelector<HTMLImageElement>(
                "[data-next-layer] img",
              );
              if (image && !image.complete) return;
              go(next, DISSOLVE_MS);
            }}
          />
        );
      })}
      {/*
        위쪽: 푸터처럼 진보라(#24202e) 그라데이션 — 흰 헤더 글자가 읽히게
      */}
      <div
        aria-hidden
        className={classNames(
          "pointer-events-none absolute inset-x-0 top-0 z-10 h-44",
          "bg-linear-to-b from-[#24202e]/80 to-transparent",
        )}
      />
      {count > 1 ? (
        <div
          className={classNames(
            // 층은 드래그를 막지 않고(pointer-events-none), 버튼만 눌림
            "pointer-events-none absolute inset-x-0 bottom-0 z-10",
            "flex items-end justify-end",
            // 좌우: 사이트 바깥 여백(헤더 로고 · 아래 본문과 같은 세로줄) — 좁은 20px · 중간부터 40px
            "px-5 pt-24 pb-6 md:px-10 md:pb-10",
            // 이전 · 다음이 화면 오른쪽 아래 에이전트 구를 피함 — 단, 배너가 화면 아래 끝까지 차서 구와 만날 때만
            //   (세로로 긴 태블릿 · 폰은 배너가 화면 중간에서 끝나 구가 배너 아래에 있으므로 비우지 않음 → 오른쪽이 휑하지 않게)
            // 중간 화면부터: 배너 높이 = min(화면 폭 × 912/1440, 화면 높이). 화면이 가로 7 : 세로 5 보다 넓으면 배너 아래 끝이
            //   구 높이(아래 88px) 안까지 내려옴 → 구 오른쪽 위치 32 + 구 56 + 바깥 여백 40 = 128px (pr-32)
            //   (구 위치 · 크기는 Layout.tsx 의 AgentBlob: right-5 · md:right-8, size 56)
            IS_AGENT_VISIBLE && "md:[@media(min-aspect-ratio:7/5)]:pr-32",
            // 흰 쪽수(01 / 15)가 읽히도록 아래에만 옅게
            "bg-linear-to-t to-transparent",
            GRADIENT[number] ?? "from-black/70",
            "text-white",
          )}
        >
          <div
            className={classNames(
              "pointer-events-auto flex shrink-0 items-center gap-3",
              // 좁은 화면: 배너가 화면 62% 높이(최소 384px)라 보통은 구와 만나지 않음.
              //   화면 높이가 460px 이하(작은 폰을 가로로)일 때만 배너 아래 끝이 구 높이(아래 76px) 안까지 내려오므로 구를 피함
              //   구 오른쪽 위치 20 + 구 56 + 바깥 여백 20 = 96px → 상자 여백 20 에 76px 더 (mr-19)
              IS_AGENT_VISIBLE && "max-md:[@media(max-height:28.75rem)]:mr-19",
            )}
          >
            {arrow(-1)}
            <p
              // 저절로 넘어가는 동안에는 스크린리더가 몇 초마다 읽지 않게
              aria-live={reduce ? "polite" : "off"}
              className={classNames(
                "min-w-14 text-center",
                "font-neuehaas text-sm font-medium tabular-nums",
              )}
            >
              {twoDigits(index + 1)} / {twoDigits(count)}
            </p>
            {arrow(1)}
          </div>
        </div>
      ) : null}
    </section>
  );
}
