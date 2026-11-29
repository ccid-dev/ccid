"use client";

import classNames from "classnames";
import { useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import { FOCUS_BACKCASTING, FOCUS_FUTURES } from "./futures-cone-paths";

/**
 * 홈 About 오른쪽 그림: 퓨처스 콘(Futures cone) 단계 애니메이션. (원본: claude.ai 아티팩트 "Futures cone")
 * 1. Now · Then — 2. 원뿔 꼭짓점(지금)에서 원이 퍼지듯 가능한 · 개연성 있는 · 개연적 · 바람직한 미래 영역이 차례로 드러남
 * 3. 바람직한 미래에서 프로토타입으로 거꾸로 오는 백캐스팅 화살표 → 다 보여 준 뒤 5초 머물고 사라졌다가 처음부터 다시
 * - 단계마다 그 영역만 또렷하게 두고 나머지는 카드색 덮개로 옅게 (초점) · 선은 그려지듯, 라벨은 아래에서 떠오름
 * - 그림을 누르면 처음부터 · 아래 눈금을 누르면 그 단계부터 · Pause 로 멈춤
 * - 화면에 35% 이상 들어오면 시작 · 움직임 줄이기 설정이면 다 그려진 그림만 (눈금 · 버튼 없음)
 * 카드 폭(약 350px)에 맞춰 원본보다 라벨을 크게(16 → 46) 하고 라벨 자리 · 보이는 영역을 다시 잡았습니다.
 * 그림(이미지)은 흰 바탕이라 곱하기(multiply)로 겹쳐 카드색(gray-100) 위에 자연스럽게 얹습니다.
 */

/** 원본 그림 크기 (이미지 · 좌표 기준) */
const W = 1742;
const H = 1059;
/** 보이는 영역: 원뿔 + 커진 라벨이 다 들어오도록 */
const VIEW_BOX = "320 80 1280 740";
/** 그림 층: 0 = 빈 원뿔(선만), 1~5 = 아래 REVEALS 동그라미로 차례로 드러나는 영역 */
const layerSrc = (i: number) => `/img/futures-cone/layer-${i}.webp`;

/** 그림과 같은 보라 회색 계열 */
const INK = "#2F2A4A";
const LINE = "#A6A2BF";
const MUTED = "#8E89A8";
const ACCENT = "#4B3FA3";
const DOT = "#7B75A0";

/** 시간표 (ms) · 곡선 · 초점 덮개 진하기 */
const T = {
  veil: 450,
  draw: 560,
  lab: 380,
  hold: 1500,
  out: 380,
  rest: 350,
  final: 5000,
  restart: 700,
  reveal: 900,
};
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const VEIL = 0.62;

/** 영역을 원이 퍼지듯 드러내는 동그라미 (중심 · 다 퍼진 반지름) — 1~3: 원뿔 꼭짓점(지금)에서, 4~5: 바람직한 미래에서 */
const REVEALS = [
  { cx: 444.75, cy: 784, r: 920 },
  { cx: 444.75, cy: 784, r: 920 },
  { cx: 444.75, cy: 784, r: 920 },
  { cx: 1030.79, cy: 321.59, r: 120 },
  { cx: 1030.79, cy: 321.59, r: 680 },
];

/** 단계: 초점 덮개 구멍 · 같은 단계 안 요소 사이 간격 · 드러낼 층 번호 · 시작 늦춤 */
const STEPS = [
  { focus: null, stagger: 110, reveal: [], offset: 0 },
  { focus: "fc-focus-futures", stagger: 500, reveal: [1, 2, 3, 4], offset: 0 },
  { focus: "fc-focus-backcasting", stagger: 500, reveal: [5], offset: 750 },
] as const;

/* ---------- 그림 조각 (data-part 로 애니메이션 대상을 찾음) ---------- */

function Label({
  x,
  y,
  anchor,
  muted,
  children,
}: {
  x: number;
  y: number;
  anchor: "start" | "end";
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <text
      data-part="label"
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={muted ? 40 : 46}
      fill={muted ? MUTED : INK}
    >
      {children}
    </text>
  );
}

function Leader({ d, arrow }: { d: string; arrow?: boolean }) {
  return (
    <path
      data-part="leader"
      d={d}
      fill="none"
      stroke={arrow ? ACCENT : LINE}
      strokeWidth={arrow ? 5.5 : 3.2}
      strokeLinecap="round"
    />
  );
}

function Anchor({ cx, cy, big }: { cx: number; cy: number; big?: boolean }) {
  return (
    <circle
      data-part="anchor"
      cx={cx}
      cy={cy}
      r={big ? 10 : 7}
      fill={big ? INK : DOT}
    />
  );
}

export function FuturesCone({
  labels,
}: {
  labels: Dictionary["about"]["futuresCone"];
}) {
  const reduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const veilRef = useRef<SVGRectElement>(null);
  const layersRef = useRef<SVGGElement>(null);
  const groupRefs = useRef<(SVGGElement | null)[]>([]);
  const revealRefs = useRef<(SVGCircleElement | null)[]>([]);
  /** 버튼에서 부르는 조작 (애니메이션 루프는 effect 안에 있음) */
  const api = useRef<{ jump: (i: number) => void; toggle: () => void } | null>(
    null,
  );
  /** 지금 단계 (-1 = 다 그린 뒤 머무는 중) · 이번 바퀴에서 지나온 마지막 단계 · 멈춤 */
  const [step, setStep] = useState(-1);
  const [seen, setSeen] = useState(-1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const svg = svgRef.current;
    const veil = veilRef.current;
    const layers = layersRef.current;
    // 지금 붙어 있는 요소를 복사해 둠 (ref 배열은 나중에 비워질 수 있어서 — 개발 모드의 효과 두 번 실행 등)
    const groups = [...groupRefs.current];
    const circles = [...revealRefs.current];
    if (!svg || !veil || !layers) return;
    if (groups.length < STEPS.length || groups.some((g) => !g)) return;
    if (circles.length < REVEALS.length || circles.some((c) => !c)) return;
    const gs = groups as SVGGElement[];
    const cs = circles as SVGCircleElement[];

    const parts = (g: Element, part: string) => [
      ...g.querySelectorAll<SVGGraphicsElement>(`[data-part="${part}"]`),
    ];
    const cancelAll = (el: Element) =>
      el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    const setReveal = (n: number, full: boolean) =>
      cs[n - 1]!.setAttribute("r", full ? String(REVEALS[n - 1]!.r) : "0");

    const showFinal = (i: number) => {
      const g = gs[i]!;
      STEPS[i]!.reveal.forEach((n) => setReveal(n, true));
      cancelAll(g);
      g.style.opacity = "1";
      parts(g, "leader").forEach((p) => {
        p.style.strokeDasharray = "none";
        p.style.strokeDashoffset = "0";
      });
      [
        ...parts(g, "label"),
        ...parts(g, "anchor"),
        ...parts(g, "head"),
      ].forEach((e) => (e.style.opacity = "1"));
    };
    const hide = (i: number) => {
      const g = gs[i]!;
      STEPS[i]!.reveal.forEach((n) => setReveal(n, false));
      cancelAll(g);
      g.style.opacity = "0";
    };

    // 움직임 줄이기: 다 그려진 그림만
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      STEPS.forEach((_, i) => showFinal(i));
      return;
    }

    let token = 0;
    let isPaused = false;

    // 멈춘 동안에는 흐르지 않는 시계 (다른 바퀴가 시작되면 false 로 끝남)
    const wait = (ms: number, my: number) =>
      new Promise<boolean>((resolve) => {
        let left = ms;
        let last = performance.now();
        const tick = (now: number) => {
          if (my !== token) return resolve(false);
          const dt = now - last;
          last = now;
          if (!isPaused) left -= dt;
          if (left <= 0) return resolve(true);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });

    // 층을 드러내는 동그라미를 키움 (영역이 중심에서 바깥으로 그려지듯)
    const grow = (n: number, delay: number, my: number) => {
      const c = cs[n - 1]!;
      const R = REVEALS[n - 1]!.r;
      const t0 = performance.now() + delay;
      const frame = (now: number) => {
        if (my !== token) return;
        const p = Math.min(1, Math.max(0, (now - t0) / T.reveal));
        c.setAttribute("r", (R * (1 - (1 - p) ** 3)).toFixed(1));
        if (p < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    };

    const enter = (i: number) => {
      const g = gs[i]!;
      const { focus, stagger, reveal, offset } = STEPS[i]!;
      setStep(i);
      setSeen(i);
      cancelAll(g);
      veil.getAnimations().forEach((a) => a.cancel());
      g.style.opacity = "1";
      const leaders = parts(g, "leader") as SVGPathElement[];
      leaders.forEach((p) => {
        const length = p.getTotalLength();
        p.style.strokeDasharray = `${length}`;
        p.style.strokeDashoffset = `${length}`;
      });
      [
        ...parts(g, "label"),
        ...parts(g, "anchor"),
        ...parts(g, "head"),
      ].forEach((e) => (e.style.opacity = "0"));
      if (focus) {
        veil.setAttribute("mask", `url(#${focus})`);
        veil.animate([{ opacity: 0 }, { opacity: VEIL }], {
          duration: T.veil,
          easing: EASE,
          fill: "forwards",
        });
      }
      reveal.forEach((n, k) => grow(n, 60 + k * stagger, token));
      parts(g, "anchor").forEach((a, k) =>
        a.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 180,
          delay: offset + 120 + k * stagger,
          fill: "forwards",
        }),
      );
      leaders.forEach((p, k) =>
        p.animate(
          [
            { strokeDashoffset: p.style.strokeDashoffset },
            { strokeDashoffset: "0" },
          ],
          {
            duration: T.draw,
            delay: offset + 140 + k * stagger,
            easing: EASE,
            fill: "forwards",
          },
        ),
      );
      parts(g, "head").forEach((h) =>
        h.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 200,
          delay: offset + 140 + T.draw,
          fill: "forwards",
        }),
      );
      const base = offset + (leaders.length ? 140 + T.draw * 0.7 : 120);
      parts(g, "label").forEach((t, k) =>
        t.animate(
          [
            { opacity: 0, transform: "translateY(14px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: T.lab,
            delay: base + k * stagger,
            easing: EASE,
            fill: "forwards",
          },
        ),
      );
    };

    // 라벨은 남기고 초점 덮개만 걷음
    const lift = (i: number) => {
      if (!STEPS[i]!.focus) return;
      veil.animate([{ opacity: VEIL }, { opacity: 0 }], {
        duration: T.out,
        easing: "ease-in-out",
        fill: "forwards",
      });
    };

    const run = async (start: number) => {
      const my = ++token;
      for (let i = start; i < STEPS.length; i++) {
        enter(i);
        const { offset, stagger } = STEPS[i]!;
        const count = parts(gs[i]!, "label").length;
        const shown = await wait(
          offset + T.draw + T.lab + (count - 1) * stagger + T.hold,
          my,
        );
        if (!shown) return;
        lift(i);
        if (!(await wait(T.out + T.rest, my))) return;
      }
      // 다 그린 그림에서 머물다가, 사라지고 처음부터 다시
      setStep(-1);
      if (!(await wait(T.final, my))) return;
      [...gs, layers].forEach((g) =>
        g.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 600,
          easing: "ease-in",
          fill: "forwards",
        }),
      );
      if (!(await wait(600 + T.restart, my))) return;
      STEPS.forEach((_, i) => hide(i));
      layers.getAnimations().forEach((a) => a.cancel());
      void run(0);
    };

    const jump = (i: number) => {
      token++;
      veil.getAnimations().forEach((a) => a.cancel());
      veil.style.opacity = "0";
      layers.getAnimations().forEach((a) => a.cancel());
      STEPS.forEach((_, k) => (k < i ? showFinal(k) : hide(k)));
      isPaused = false;
      setPaused(false);
      void run(i);
    };

    api.current = {
      jump,
      toggle: () => {
        isPaused = !isPaused;
        setPaused(isPaused);
      },
    };

    // 화면에 들어오면 (글꼴이 준비된 뒤) 0.5초 쉬고 시작
    let started = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((e) => e.isIntersecting)) return;
        started = true;
        observer.disconnect();
        void wait(500, token).then((ok) => {
          if (ok) void run(0);
        });
      },
      { threshold: 0.35 },
    );
    void document.fonts.ready.then(() => observer.observe(svg));

    return () => {
      token++;
      observer.disconnect();
      api.current = null;
      [...gs, layers, veil].forEach(cancelAll);
    };
  }, []);

  return (
    <figure className={classNames("size-full", "flex flex-col gap-1")}>
      <svg
        ref={svgRef}
        viewBox={VIEW_BOX}
        role="img"
        aria-label={labels.label}
        cursor-label={labels.replay}
        onClick={() => api.current?.jump(0)}
        className={classNames(
          "min-h-0 w-full flex-1",
          // 바탕 사각형 · 그림이 보이는 영역보다 커서, SVG 상자 밖으로 넘치지 않게 잘라 둠 (기본 overflow: hidden)
          "cursor-pointer",
          "font-neuehaas font-medium",
        )}
      >
        <defs>
          {/* 초점 덮개 구멍: 흰 = 덮음 · 검정 = 뚫림 */}
          <mask
            id="fc-focus-futures"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={W}
            height={H}
          >
            <rect width={W} height={H} fill="white" />
            {FOCUS_FUTURES.map((d, i) => (
              <path key={i} d={d} fill="black" />
            ))}
          </mask>
          <mask
            id="fc-focus-backcasting"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width={W}
            height={H}
          >
            <rect width={W} height={H} fill="white" />
            {FOCUS_BACKCASTING.map((d, i) => (
              <path key={i} d={d} fill="black" />
            ))}
          </mask>
          {REVEALS.map((reveal, i) => (
            <mask
              key={i}
              id={`fc-reveal-${i + 1}`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={W}
              height={H}
            >
              <circle
                ref={(el) => {
                  revealRefs.current[i] = el;
                }}
                cx={reveal.cx}
                cy={reveal.cy}
                r="0"
                fill="white"
              />
            </mask>
          ))}
        </defs>

        {/* 카드색 바탕 + 흰 바탕 그림을 곱하기로 얹음 (흰색은 카드색이 되고 보라는 그대로) */}
        <rect width={W} height={H} className={classNames("fill-gray-100")} />
        <g className={classNames("mix-blend-multiply")}>
          <image href={layerSrc(0)} width={W} height={H} />
          <g ref={layersRef}>
            {REVEALS.map((_, i) => (
              <image
                key={i}
                href={layerSrc(i + 1)}
                width={W}
                height={H}
                mask={`url(#fc-reveal-${i + 1})`}
              />
            ))}
          </g>
        </g>

        {/* 초점 덮개: 지금 단계 영역 밖을 카드색으로 옅게 */}
        <rect
          ref={veilRef}
          width={W}
          height={H}
          className={classNames("pointer-events-none fill-gray-100")}
          style={{ opacity: 0 }}
        />

        {/* 1. Now · Then */}
        <g
          ref={(el) => {
            groupRefs.current[0] = el;
          }}
          aria-hidden
          style={{ opacity: 0 }}
        >
          <Label x={430} y={800} anchor="end">
            Now
          </Label>
          <Label x={988} y={125} anchor="start">
            Then
          </Label>
        </g>

        {/* 2. 가능한 · 개연성 있는 · 개연적 · 바람직한 미래 */}
        <g
          ref={(el) => {
            groupRefs.current[1] = el;
          }}
          aria-hidden
          style={{ opacity: 0 }}
        >
          <Leader d="M1225.46 370 L1320 370" />
          <Anchor cx={1225.46} cy={370} />
          <Label x={1334} y={385.5} anchor="start">
            Possible
          </Label>
          <Leader d="M1196.8 440 L1320 440" />
          <Anchor cx={1196.8} cy={440} />
          <Label x={1334} y={455.5} anchor="start">
            Plausible
          </Label>
          <Leader d="M1165.87 510 L1320 510" />
          <Anchor cx={1165.87} cy={510} />
          <Label x={1334} y={525.5} anchor="start">
            Probable
          </Label>
          <Leader d="M1061.98 300 L1320 300" />
          <Anchor cx={1061.98} cy={300} />
          <Label x={1334} y={315.5} anchor="start">
            Preferable
          </Label>
          <Label x={508} y={700} anchor="end" muted>
            AI
          </Label>
        </g>

        {/* 3. 바람직한 미래 → 프로토타입 (백캐스팅) */}
        <g
          ref={(el) => {
            groupRefs.current[2] = el;
          }}
          aria-hidden
          style={{ opacity: 0 }}
        >
          <Leader d="M1030.79 321.59 L756.4 634.5" arrow />
          {/* 화살촉: 원본 모양을 끝점 기준으로 2.6배 */}
          <path
            data-part="head"
            d="M750.36 641.4 L754.14 630.08 L761.09 636.18 Z"
            transform="translate(750.36 641.4) scale(2.6) translate(-750.36 -641.4)"
            fill={ACCENT}
          />
          <Anchor cx={1030.79} cy={321.59} big />
          <Leader d="M932.98 433.69 L848.34 238.16" />
          <Anchor cx={932.98} cy={433.69} />
          <Label x={838} y={253} anchor="end">
            Backcasting
          </Label>
          <Leader d="M701.05 500.89 L685.05 474.89" />
          <Anchor cx={701.05} cy={500.89} />
          <Label x={677} y={490} anchor="end">
            Prototype
          </Label>
        </g>
      </svg>

      {/* 단계 눈금(누르면 그 단계부터) · 멈춤/재생 — 움직임 줄이기 설정이면 없음 */}
      {reduce ? null : (
        <div className={classNames("flex items-center justify-end gap-4")}>
          <ol
            aria-label={labels.stepsLabel}
            className={classNames("flex items-center gap-1.5")}
          >
            {labels.steps.map((name, i) => (
              <li key={name}>
                <button
                  type="button"
                  aria-label={name}
                  aria-current={step === i ? "step" : undefined}
                  onClick={() => api.current?.jump(i)}
                  className={classNames(
                    "group/tick w-6 py-2.5",
                    "cursor-pointer",
                  )}
                >
                  <span
                    aria-hidden
                    className={classNames(
                      "block h-0.5 rounded-full",
                      "transition-colors duration-300",
                      step === i
                        ? "bg-[#2F2A4A]"
                        : i <= seen
                          ? "bg-[#B0A8EA]"
                          : "bg-[#DCD9EE] group-hover/tick:bg-[#B0A8EA]",
                    )}
                  />
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => api.current?.toggle()}
            className={classNames(
              "py-1",
              "cursor-pointer",
              "font-neuehaas text-xs font-medium text-[#2F2A4A] underline-offset-4 hover:underline",
            )}
          >
            {paused ? labels.play : labels.pause}
          </button>
        </div>
      )}
    </figure>
  );
}
