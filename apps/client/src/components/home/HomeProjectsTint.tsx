"use client";

import classNames from "classnames";
import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * 홈 Projects 구역 바탕: 처음엔 사이트 바탕색(흰색)이었다가, 구역 윗선이 화면 맨 위(0px)에 닿으면 오프화이트(gray-100)로 바뀝니다.
 * - 오프화이트 층은 위쪽이 투명 → 화면 높이 40% 지점에서 gray-100, 아래쪽도 끝에서 30% 위부터 다시 투명해지게 깔려서
 *   구역이 시작되고 끝나는 경계가 선으로 보이지 않음
 * - 색은 그 층의 투명도로 바꿉니다 (배경색 전환 대신 opacity)
 * - 켜져 있으면 data-tint="on" (group/tint) — 안쪽 프로젝트 줄이 이걸 보고 흰 카드로 차례로 바뀜 (HomeProjects)
 * - 들어올 때: 2초 · ease-in-out (천천히 시작 → 가운데서 빨라짐 → 천천히 끝남)
 * - 빠질 때(위로 되돌려 구역 윗선이 다시 화면 안으로 내려오면): 0.5초 · ease-out 으로 빠르게 흰색
 *   (전환 시간 · 곡선은 바뀌어 갈 상태 쪽 값이 쓰여서, 켜진 상태에 2초 · 꺼진 상태에 0.5초를 둠)
 * - 움직임 줄이기 설정이면 전환 없이 바로 바뀜
 */
export function HomeProjectsTint({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    // 구역 윗선이 화면 맨 위에 닿았거나 지나갔고, 구역이 아직 화면에 남아 있으면 켬
    const check = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      setOn(rect.top <= 0 && rect.bottom > 0);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-tint={on ? "on" : "off"}
      className={classNames("group/tint", "relative isolate")}
    >
      <div
        aria-hidden
        className={classNames(
          "pointer-events-none absolute inset-0 -z-10",
          "bg-[linear-gradient(to_bottom,transparent,var(--color-gray-100)_40svh,var(--color-gray-100)_calc(100%_-_30svh),transparent)]",
          "transition-opacity motion-reduce:transition-none",
          on
            ? "opacity-100 duration-2000 ease-[cubic-bezier(0.65,0,0.35,1)]"
            : "opacity-0 duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]",
        )}
      />
      {children}
    </div>
  );
}
