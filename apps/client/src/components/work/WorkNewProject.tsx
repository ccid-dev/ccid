"use client";

import { Button } from "@repo/common";
import classNames from "classnames";
import {
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { addProject } from "@/app/[lang]/work/actions";
import type { Dictionary } from "@/i18n";
import { PlusIcon } from "./WorkPeople";

const NEW_CATEGORY = "new";

/** "새 프로젝트" 버튼과 입력 창. 저장되면 창을 닫고 새로 생긴 줄로 옮겨 갑니다. */
export function WorkNewProject({
  categories,
  dict,
}: {
  /** 지금 쓰고 있는 구분 */
  categories: string[];
  dict: Dictionary["work"]["edit"];
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const [category, setCategory] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState("");
  const [isSaving, startSaving] = useTransition();
  const isBackwards = Boolean(start && end && end < start);

  const close = () => {
    if (!isSaving) dialogRef.current?.close();
  };

  useEffect(() => {
    if (!created) return;
    dialogRef.current?.close();
    const row = document.getElementById(`work-${created}`);
    if (!row) return;
    row.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    // 다음에 할 일은 보통 사람 넣기라서 PM 의 + 로
    row
      .querySelector<HTMLElement>("dl [aria-label]")
      ?.focus({ preventScroll: true });
  }, [created]);

  const save = (formData: FormData) => {
    setError("");
    startSaving(async () => {
      const result = await addProject(formData).catch(() => ({
        status: "failed" as const,
        id: undefined,
      }));
      startSaving(() => {
        if (result.status === "ok" && result.id) {
          formRef.current?.reset();
          setCategory("");
          setStart("");
          setEnd("");
          setCreated(result.id);
        } else if (result.status !== "locked")
          setError(
            result.status === "busy" || result.status === "invalid"
              ? dict[result.status]
              : dict.failed,
          );
      });
    });
  };

  const field = classNames(
    "h-11 w-full min-w-0",
    "px-3",
    "appearance-none rounded-lg bg-black/[0.06] outline-offset-2 transition-colors duration-150 hover:bg-black/[0.09] focus-visible:outline-2 focus-visible:outline-purple disabled:opacity-50",
    "text-base",
  );

  return (
    <>
      <Button
        size="lg"
        aria-haspopup="dialog"
        aria-label={dict.newLabel}
        onClick={() => {
          setError("");
          dialogRef.current?.showModal();
        }}
        className={classNames(
          "outline-offset-2 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple",
        )}
      >
        <PlusIcon />
        New
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          if (isSaving) event.preventDefault();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className={classNames(
          "max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-lg",
          "m-auto overflow-y-auto overscroll-contain",
          "p-0",
          [
            "rounded-3xl bg-[#fff] shadow-2xl",
            "transition-[opacity,translate] duration-300 ease-out starting:open:translate-y-4 starting:open:opacity-0 motion-reduce:transition-none",
            "backdrop:bg-black/30 backdrop:backdrop-blur-sm",
          ],
          "text-main",
        )}
      >
        <form
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            if (isBackwards)
              form.querySelector<HTMLElement>("[name=endDate]")?.focus();
            else save(new FormData(form));
          }}
          className={classNames("flex flex-col gap-6", "p-6 md:p-8")}
        >
          <div>
            <h2
              id={titleId}
              className={classNames("text-xl leading-snug font-medium")}
            >
              {dict.newProject}
            </h2>
            <p
              className={classNames(
                "mt-1",
                "text-sm leading-6 break-keep text-black/65",
              )}
            >
              {dict.newProjectHint}
            </p>
          </div>

          <fieldset
            disabled={isSaving}
            className={classNames(
              "min-w-0",
              "grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2",
            )}
          >
            <Field label={dict.name} className="sm:col-span-2">
              <input
                name="title"
                required
                maxLength={120}
                autoComplete="off"
                className={field}
              />
            </Field>
            <Field label={dict.category}>
              <span className={classNames("relative block")}>
                <select
                  name="category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className={classNames(field, "pr-9")}
                >
                  <option value="">{dict.noCategory}</option>
                  {categories.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  <option value={NEW_CATEGORY}>{dict.newCategory}</option>
                </select>
                <svg
                  aria-hidden
                  viewBox="0 0 12 12"
                  className={classNames(
                    "size-3",
                    "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2",
                  )}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m3 4.5 3 3 3-3" />
                </svg>
              </span>
            </Field>
            <Field label={dict.partner}>
              <input
                name="partner"
                maxLength={80}
                autoComplete="off"
                className={field}
              />
            </Field>
            {category === NEW_CATEGORY ? (
              <Field label={dict.newCategoryName} className="sm:col-span-2">
                <input
                  name="newCategory"
                  required
                  autoFocus
                  maxLength={40}
                  autoComplete="off"
                  className={field}
                />
              </Field>
            ) : null}
            <Field label={dict.start}>
              <input
                name="startDate"
                type="date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className={field}
              />
            </Field>
            <Field label={dict.end}>
              <input
                name="endDate"
                type="date"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                aria-invalid={isBackwards || undefined}
                aria-describedby={`${titleId}-message`}
                className={field}
              />
            </Field>
            <Field label={dict.deadline}>
              <input name="deadline" type="date" className={field} />
            </Field>
          </fieldset>

          <div
            className={classNames(
              "flex flex-col gap-4 sm:flex-row sm:items-center",
            )}
          >
            <p
              id={`${titleId}-message`}
              aria-live="polite"
              className={classNames(
                "min-w-0 flex-1 empty:max-sm:-mt-4",
                "text-sm leading-snug break-keep text-red-700",
              )}
            >
              {isBackwards ? dict.periodError : error}
            </p>
            <div className={classNames("flex justify-end gap-2")}>
              <Button
                size="lg"
                variant="ghost"
                disabled={isSaving}
                onClick={close}
                className={classNames(
                  "outline-offset-2 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple",
                )}
              >
                {dict.cancel}
              </Button>
              <Button
                type="submit"
                size="lg"
                loading={isSaving}
                className={classNames(
                  "outline-offset-2 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple",
                )}
              >
                {isSaving ? dict.saving : dict.add}
              </Button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={classNames("min-w-0", "block", className)}>
      <span className={classNames("mb-2 block", "text-sm font-medium")}>
        {label}
      </span>
      {children}
    </label>
  );
}
