"use client";

import classNames from "classnames";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { DriftLayer } from "./DriftLayer";

/**
 * 홈 첫 화면 ~ About 을 함께 덮는 배경 (Figma "home-gradient-layer", 1440 기준 1440×2246).
 * 감싼 구역들(히어로 · About)은 그대로 각자 구역이고, 배경만 그 뒤에 한 장으로 깔립니다.
 * 이미지 없이 CSS 로 그립니다. 움직임은 motion/react (motion.div) 로 붙입니다.
 *
 * ① 진보라 그라디언트 (Figma "image · gradient"): 1440 기준 1273px 높이 · 위로 67px 올라가 있음 (위 67px 는 잘림)
 *    Figma 에는 이미지로 들어 있어 픽셀 값에서 뽑은 색: rgb(28 0 112)(불투명) → rgb(183 112 255 / 0) 직선 (10% 마다 단계)
 *    원 그라디언트의 투명해지는 끝(49.97% → 100%)도 Figma 처럼 흰색 쪽으로 섞이도록 중간 단계를 넣음
 *    (CSS 그라디언트는 투명도를 곱한 채로 섞어, 단계가 적으면 Figma 보다 어둡고 푸르게 보임)
 * ② 큰 원 (Figma "Group 2085670141" 의 두 Ellipse): 원 윗선은 화면 높이에 비례해 위에서 15.3svh (1440×900 에서 138px, 최소 96px = 헤더 아래), 지름 1981px ≈ 137.6vw (좁은 화면은 최소 999px)
 *    - 바깥 원: 흰색 5% + 바깥으로 번지는 흰 빛 두 겹 (그림자 흐림 100px · 50px)
 *    - 안쪽 원: 위쪽 가운데에서 퍼지는 원형 그라디언트(80%) + 안쪽 그림자 네 겹
 *      색: 진보라 → 연보라 → 아래로 밝은 쿨그레이 → 흰색 (예전 하늘색 단계를 쿨그레이로 바꿈 · 따로 채도를 낮추는 층은 없앰)
 *    - 그림자 크기는 1981px 원 기준 값을 원 지름 비율(cqw = 원 지름의 1%)로 바꿔, 원이 작아져도 모양이 같게
 *
 * 배경 층 높이 = 원 윗선 + 원 지름 + 아래 여백 126 (= 1440×900 에서 2246px)
 * 스크롤: 배경 층은 처음엔 같이 올라가다가, 층 아래 끝이 화면 아래에 닿으면 멈춰 있음 (sticky)
 *   → About 이 화면에 고정된 채 항목을 넘기는 동안에도 원 아래쪽(쿨그레이 → 흰색)이 계속 보이고, About 이 끝나면 같이 올라감
 *   배경 층은 음수 아래 여백으로 자리를 차지하지 않고 내용 뒤에 겹침
 * - 넘친 부분(가로로 넓은 원 · 위로 올라간 그라디언트)은 overflow-clip 으로 자름.
 *   hidden 과 달리 스크롤 상자를 만들지 않아 About 안의 sticky 가 그대로 동작합니다.
 * - 헤더 흰 글자 구역(data-header-tone="dark", HeaderTone)도 여기서 정함
 * 모션: 원이 아래에서 천천히 떠오름 · 평소에는 원 안 빛 덩어리들이 흘러다니며 일렁임 (CIRCLE_GLOW).
 *   움직임 줄이기 설정이면 둘 다 없이 바로 보입니다.
 */

/**
 * 원 안 일렁임: 보라 → 쿨그레이 경계에서 빛 덩어리 3개가 천천히 흘러다님 (DriftLayer, 투명도뿐 아니라 "자리"가 움직여서 눈에 잘 띔).
 * 자리는 원 상자 대비 % (1440×900 첫 화면에서 "cciD." 아래쪽부터 보임).
 * - sky: 밝은 쿨그레이 띠가 좌우로 길게 오가며 살짝 기울고 (예전 하늘색) · violet: 보라 기운이 반대로 오가며 경계를 밀고 당김 · glint: 작은 흰 빛이 가로지름
 * - frames 값: x · y 는 덩어리 자기 크기 대비 %, rotate 는 도, scale 은 배율, 처음 = 끝
 * - 덩어리 가장자리는 가운데 → 끝을 부드러운 곡선(1 − smoothstep, 0 · 25 · 50 · 75 · 100%)으로 옅어지게:
 *   중간 한 단계만 두면 그 자리에서 기울기가 꺾여 덩어리 테두리가 층처럼 보임 (피드백)
 * - seconds 를 서로 다르게 둬서 같은 모양이 반복되지 않음
 */
const CIRCLE_GLOW = {
  sky: {
    style: { left: "12%", top: "26%", width: "76%", height: "24%" },
    className:
      "bg-[radial-gradient(closest-side,rgb(236_239_246/0.9),rgb(236_239_246/0.76)_25%,rgb(236_239_246/0.45)_50%,rgb(236_239_246/0.14)_75%,rgb(236_239_246/0))]",
    frames: {
      x: [-14, 14, -14],
      y: [-6, 8, -6],
      rotate: [-3, 3, -3],
      scale: [1, 1.12, 1],
      opacity: [0.4, 0.75, 0.4],
    },
    seconds: 9,
    delay: 0,
  },
  violet: {
    style: { left: "4%", top: "20%", width: "64%", height: "22%" },
    className:
      "bg-[radial-gradient(closest-side,rgb(150_110_255/0.7),rgb(150_110_255/0.59)_25%,rgb(150_110_255/0.35)_50%,rgb(150_110_255/0.11)_75%,rgb(150_110_255/0))]",
    frames: {
      x: [18, -18, 18],
      y: [4, -6, 4],
      rotate: [4, -4, 4],
      scale: [1.08, 0.95, 1.08],
      opacity: [0.9, 0.4, 0.9],
    },
    seconds: 12,
    delay: 1.5,
  },
  glint: {
    style: { left: "30%", top: "38%", width: "34%", height: "10%" },
    className:
      "bg-[radial-gradient(closest-side,rgb(248_249_252/0.85),rgb(248_249_252/0.72)_25%,rgb(248_249_252/0.43)_50%,rgb(248_249_252/0.13)_75%,rgb(248_249_252/0))]",
    frames: {
      x: [-120, 120, -120],
      y: [0, -30, 0],
      scale: [1, 1.2, 1],
      opacity: [0.15, 0.5, 0.15],
    },
    seconds: 14,
    delay: 3,
  },
} as const;

/**
 * 광원 움직임 (피드백 #89): 보라 · 흰 층이 한 광원을 따라 함께 밀리는 느낌.
 * 같은 seconds 로 ① 진보라(위아래)와 원 안 큰 흰 빛(좌우)을 묶어 움직입니다. purpleY 는 px.
 */
const LIGHT = {
  seconds: 22,
  purpleY: [0, 36, 0],
  glow: {
    style: { left: "-10%", top: "-6%", width: "70%", height: "46%" },
    className:
      "mix-blend-screen bg-[radial-gradient(closest-side,rgb(255_255_255/0.55),rgb(255_255_255/0.46)_25%,rgb(255_255_255/0.28)_50%,rgb(255_255_255/0.09)_75%,rgb(255_255_255/0))]",
    frames: {
      x: [0, 58, 0],
      y: [0, 10, 0],
      scale: [1, 1.08, 1],
      opacity: [0.7, 1, 0.7],
    },
  },
} as const;

export function HomeGradientLayer({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();

  return (
    <div className={classNames("relative isolate overflow-clip")}>
      <div
        aria-hidden
        className={classNames(
          "h-[calc(max(96px,15.3svh)+126px+max(137.6vw,999px))] -mb-[calc(max(96px,15.3svh)+126px+max(137.6vw,999px))]",
          // 화면보다 층이 길면 (층 높이 - 화면 높이) 만큼 올라간 뒤 멈춤 · 화면이 더 길면 맨 위에 그대로
          "pointer-events-none sticky top-[min(0px,calc(100svh-max(96px,15.3svh)-126px-max(137.6vw,999px)))] -z-10",
          // Figma 레이어 바탕은 순수 흰색 #fff (사이트 바탕 #fbfbfb 위에서는 원 아래쪽 · 흰 빛이 탁해 보임)
          // 이 프로젝트는 테마에서 white 를 #fbfbfb 로 바꿔 두어 bg-white 가 아니라 #fff 를 직접 씀
          "bg-[#fff]",
          "",
        )}
      >
        {/* ① 진보라 그라디언트 — 광원이 움직이듯 천천히 위아래로 밀림 (LIGHT, 움직임 줄이기면 멈춤) */}
        <motion.div
          // transform 문자열로 줘야 브라우저 합성 단계에서 돌아 가벼움 (y 속성은 매 프레임 자바스크립트)
          animate={
            reduce
              ? undefined
              : {
                  transform: LIGHT.purpleY.map(
                    (y) => `translate3d(0, ${y}px, 0)`,
                  ),
                }
          }
          transition={{
            duration: LIGHT.seconds,
            ease: "easeInOut",
            repeat: Infinity,
          }}
          className={classNames(
            // 진보라 위 배경: 1440×900 에서 1273px (화면이 높으면 같이 길어짐)
            "h-[max(1273px,141.4svh)] w-full",
            "absolute -top-16.75 left-0",
            // 10% 마다 이미지에서 뽑은 색. (CSS 는 투명도를 곱한 채로 섞어 중간이 어두워지므로 단계를 촘촘히)
            "bg-[linear-gradient(180deg,rgb(28_0_112)_0%,rgb(42_10_125/0.91)_10%,rgb(58_22_140/0.81)_20%,rgb(74_34_155/0.7)_30%,rgb(90_45_168/0.6)_40%,rgb(107_57_184/0.49)_50%,rgb(124_70_199/0.39)_60%,rgb(141_81_214/0.28)_70%,rgb(155_94_227/0.18)_80%,rgb(167_102_244/0.08)_90%,rgb(183_112_255/0)_100%)]",
            "",
          )}
        />

        {/*
          ⑤ 입자(grain): 그라디언트가 단계로 끊겨 보이는 띠(밴딩)를 흐트러뜨려 경계를 안 보이게 (public/img/noise.svg, 아주 옅게 · 7% → 10%)
        */}
        <div
          className={classNames(
            "absolute inset-0 z-10",
            "pointer-events-none",
            "bg-[url(/img/noise.svg)] bg-size-[240px_240px] opacity-[0.1] mix-blend-overlay",
          )}
        />
        {/* ② 큰 원 (@container: 안쪽 그림자 크기를 원 지름 비율 cqw 로) */}
        <motion.div
          className={classNames(
            "@container size-[max(137.6vw,999px)]",
            "absolute top-[max(96px,15.3svh)] left-1/2 -translate-x-1/2",
            "",
          )}
          // initial 은 서버 · 브라우저가 같아야 해서(hydration) 그대로 두고, 움직임 줄이기면 바로 보이게
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduce
              ? { duration: 0 }
              : { duration: 1.1, ease: [0.22, 1, 0.36, 1] }
          }
        >
          {/* 바깥 원: 흰색 5% · 바깥 흰 빛 (흐림 100px · 50px → 원 지름의 5.048% · 2.524%) */}
          <motion.div
            className={classNames(
              "absolute inset-0 rounded-full",
              "bg-white/5 shadow-[0_0_5.048cqw_rgb(255_255_255/0.7),0_0_2.524cqw_rgb(255_255_255/1)]",
              "",
            )}
          />
          {/*
            안쪽 원: 원형 그라디언트 중심 (51.21%, 5.48%) · 반지름 87.61% (1735.71 / 1981.12), 색은 80% 불투명
              진보라 → 연보라(27.57%) → 밝은 쿨그레이(43.14% ~) → 흰색: 예전 하늘색 단계(160 212 255 …)를 밝은 쿨그레이로 바꿔
              보라에서 바로 옅은 회색으로 넘어감 (피드백: 따로 채도를 낮추던 층 대신 색 자체를 바꾸고 더 밝게)
            안쪽 그림자 (위에 그려지는 것부터, 1981px 기준 값 → cqw):
              분홍 y70 흐림70 40% · 연민트 y40 흐림40 25% · 보라 y450 흐림250 60% · 하늘 y69.5 흐림50 97%
            보정: Figma 값 그대로면 브라우저에서 분홍 · 보라 그림자가 원 아래쪽 테두리 안쪽에 보라 띠로 비침 (Figma 에는 없음).
              그림자 구멍을 1cqw 넓히고(spread -1cqw) 그만큼 더 내려(y +1cqw) 위쪽 가장자리는 그대로 두고 아래 테두리만 걷어냄.
              보라는 흐림도 0.85배(250 → 212px 상당)로 줄여 원 가운데 높이 양옆의 보라 기운을 Figma 와 맞춤.
              (Figma 렌더링과 픽셀 비교로 고른 값 — 1440 기준 평균 색 차이 3.7 → 2.6)
          */}
          <motion.div
            className={classNames(
              "absolute inset-0 rounded-full",
              "bg-[radial-gradient(87.61%_87.61%_at_51.21%_5.48%,rgb(88_0_169/0.8)_0%,rgb(154_149_255/0.8)_27.57%,rgb(218_221_234/0.8)_43.14%,rgb(228_231_240/0.8)_49.97%,rgb(237_239_245/0.6)_62.48%,rgb(244_245_249/0.4)_74.99%,rgb(250_250_252/0.2)_87.49%,rgb(255_255_255/0)_100%)]",
              // 분홍 · 보라는 Figma 렌더링에 맞춰 보정 (위 주석)
              "shadow-[inset_0_4.533cqw_3.533cqw_-1cqw_rgb(255_58_202/0.4),inset_0_2.019cqw_2.019cqw_rgb(211_255_245/0.25),inset_0_23.714cqw_10.726cqw_-1cqw_rgb(98_26_255/0.6),inset_0_3.51cqw_2.524cqw_rgb(90_244_255/0.97)]",
              "",
            )}
          />
          {/*
            ③ 원 안 일렁임 (평소 계속): 쿨그레이 · 보라 · 흰 빛 덩어리가 흘러다님 (CIRCLE_GLOW, DriftLayer).
            원 모양으로 자른 상자 안에서만 움직여 원 밖으로 비치지 않게 함.
            움직임 줄이기 설정이면 멈춘 채 보임
          */}
          <div
            className={classNames(
              "absolute inset-0 overflow-hidden rounded-full",
            )}
          >
            {/* 광원: 원 위쪽을 좌우로 천천히 지나가는 큰 흰 빛 (① 진보라와 같은 박자) */}
            <DriftLayer
              frames={LIGHT.glow.frames}
              seconds={LIGHT.seconds}
              className={LIGHT.glow.className}
              style={LIGHT.glow.style}
            />
            {Object.entries(CIRCLE_GLOW).map(([name, glow]) => (
              <DriftLayer
                key={name}
                frames={glow.frames}
                seconds={glow.seconds}
                delay={glow.delay}
                className={glow.className}
                style={glow.style}
              />
            ))}
          </div>
        </motion.div>
      </div>
      {/*
        About 끝: 멈춰 있던 배경이 상자 아래 끝에서 딱 잘려 보이지 않도록 바탕색으로 서서히 덮음 (배경 층 위 · 내용 아래)
      */}
      <div
        aria-hidden
        className={classNames(
          "h-[60svh]",
          "pointer-events-none absolute inset-x-0 bottom-0 -z-10",
          "bg-linear-to-b from-transparent to-background",

          "",
        )}
      />
      {/*
        헤더 글자를 흰색으로 바꾸는 구역 (HeaderTone 이 이 상자와 헤더가 겹치는지 봄).
        경계 = 흰 글자 대비가 4.5:1 아래로 떨어지는 곳: 안쪽 원 그라디언트가 rgb(88 0 169) → rgb(154 149 255) 로 밝아지는 구간에서
        밝기(상대 휘도)가 0.18 을 넘는 지점 ≈ 원 윗선 + 원 지름의 22% (예전 38.5% 는 연보라 · 하늘색 위까지 흰 글자로 남아 흐렸음)
      */}
      <div
        aria-hidden
        data-header-tone="dark"
        className={classNames(
          "h-[calc(max(96px,15.3svh)+0.22*max(137.6vw,999px))]",
          "pointer-events-none absolute inset-x-0 top-0",
          "",
        )}
      />
      {children}
    </div>
  );
}
