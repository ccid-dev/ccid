"use client";

import classNames from "classnames";
import { type ComponentProps, type ReactNode, useId, useState } from "react";

/**
 * 버튼을 누르면 그 버튼 옆에 뜨는 작은 창. 브라우저 기본 popover 라 바깥을 누르거나 Esc 로 닫히고, 커서 · 초점도 돌아옵니다.
 * 자리는 CSS anchor 로 잡고(화면 끝이면 뒤집힘), 지원하지 않는 브라우저에서는 화면 가운데에 뜹니다.
 */
export function WorkPopover({
  trigger,
  label,
  className,
  children,
  onShow,
  triggerClassName,
  ...button
}: {
  trigger: ReactNode;
  /** 창 이름 (화면 읽기 프로그램용) */
  label: string;
  /** 창 크기 */
  className?: string;
  children: (close: () => void) => ReactNode;
  /** 창이 뜬 직후. 초점을 옮길 때 */
  onShow?: (popover: HTMLDivElement) => void;
  triggerClassName: string;
} & Pick<ComponentProps<"button">, "aria-label">) {
  const id = useId();
  const anchor = `--work${id.replace(/[^\w-]/g, "")}`;
  // 사람 수만큼 있는 창이라 열린 것만 내용을 그림
  const [isOpen, setIsOpen] = useState(false);
  const close = () => document.getElementById(id)?.hidePopover();

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-expanded={isOpen}
        className={classNames(
          "relative outline-offset-2 transition-[background-color,color,scale] duration-150 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple motion-reduce:transition-none",
          triggerClassName,
        )}
        style={{ anchorName: anchor }}
        {...button}
      >
        {trigger}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        onBeforeToggle={(event) => {
          if (event.newState === "open") setIsOpen(true);
        }}
        onToggle={(event) => {
          if (event.newState === "open") onShow?.(event.currentTarget);
          else setIsOpen(false);
        }}
        className={classNames(
          "max-w-[calc(100vw-2.5rem)]",
          [
            "m-auto supports-[position-area:bottom]:m-0 supports-[position-area:bottom]:my-2",
            "[position-area:bottom_span-right] [position-try-fallbacks:flip-inline,flip-block,flip-block_flip-inline]",
            // 좁은 화면은 가로를 다 쓸 수 있게 두고 위아래로만 뒤집음
            "max-md:[position-area:bottom_span-all] max-md:[position-try-fallbacks:flip-block] max-md:supports-[position-area:bottom]:mx-5",
          ],
          "p-0",
          [
            "overflow-hidden rounded-2xl bg-[#fff] shadow-2xl",
            "transition-[opacity,translate] duration-150 ease-out starting:open:-translate-y-1 starting:open:opacity-0 motion-reduce:transition-none",
          ],
          "text-main",
          className,
        )}
        style={{ positionAnchor: anchor }}
      >
        {isOpen ? children(close) : null}
      </div>
    </>
  );
}
