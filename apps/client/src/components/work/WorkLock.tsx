"use client";

import { Button } from "@repo/common";
import classNames from "classnames";
import { useActionState, useEffect, useRef } from "react";
import { unlockWork } from "@/app/[lang]/work/actions";
import type { Dictionary } from "@/i18n";

/** 진행 현황 잠금 화면: 비밀번호 한 칸. 틀리면 칸 아래에 이유를 적고 다시 입력하도록 칸으로 돌아갑니다. */
export function WorkLock({ dict }: { dict: Dictionary["work"]["lock"] }) {
  const [state, action, pending] = useActionState(unlockWork, { tries: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const message = state.error ? dict[state.error] : null;

  useEffect(() => {
    if (state.error) inputRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className={classNames("w-full max-w-sm")}>
      <label
        htmlFor="work-password"
        className={classNames("mb-2 block", "text-sm font-medium")}
      >
        {dict.label}
      </label>
      <div className={classNames("flex items-center gap-2")}>
        <input
          ref={inputRef}
          id="work-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={100}
          aria-invalid={message ? true : undefined}
          aria-describedby="work-password-message"
          className={classNames(
            "h-11 min-w-0 flex-1",
            "px-4",
            "rounded-lg bg-black/[0.06] outline-offset-2 transition-colors duration-150 hover:bg-black/[0.09] focus-visible:outline-2 focus-visible:outline-purple",
            "text-base",
          )}
        />
        <Button
          type="submit"
          size="lg"
          loading={pending}
          className={classNames(
            "outline-offset-2 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple",
          )}
        >
          {dict.submit}
        </Button>
      </div>
      <p
        id="work-password-message"
        aria-live="polite"
        className={classNames("mt-3 min-h-5", "text-sm text-red-700")}
      >
        {pending ? null : message}
      </p>
    </form>
  );
}
