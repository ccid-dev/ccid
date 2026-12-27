"use client";

import classNames from "classnames";
import { motion, useReducedMotion } from "motion/react";

/**
 * 지나온 기간을 채우는 막대. 화면에 들어오면 한 번, 왼쪽에서 오늘까지 차오릅니다.
 * (둥근 모서리가 눌리지 않게 scale 대신 clip-path 로 엽니다)
 */
export function WorkBar({
  percent,
  className,
}: {
  percent: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className={classNames("absolute inset-y-0 left-0", className)}
      style={{ width: `${percent}%` }}
      initial={{ clipPath: "inset(0 100% 0 0)" }}
      whileInView={{ clipPath: "inset(0 0% 0 0)" }}
      viewport={{ once: true }}
      transition={
        reduce ? { duration: 0 } : { duration: 1.2, ease: [0.22, 1, 0.36, 1] }
      }
    />
  );
}
