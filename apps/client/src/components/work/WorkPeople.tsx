"use client";

import { Button, Spinner } from "@repo/common";
import { CroppedImage } from "@repo/blocks";
import classNames from "classnames";
import {
  type FormEvent,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { addPerson, removePerson } from "@/app/[lang]/work/actions";
import type { Dictionary } from "@/i18n";
import type { WorkCandidate, WorkPerson, WorkProject } from "@/libs/work";
import type { WorkEditStatus } from "@/libs/work-lock";
import { WorkPopover } from "./WorkPopover";

type Slot = "pm" | "tf";
type People = Record<Slot, (WorkPerson & { isSaving?: boolean })[]>;

type Change =
  | { type: "add"; slot: Slot; person: WorkPerson; index?: number }
  | { type: "remove"; person: WorkPerson };

type Notice =
  | { type: "removed"; slot: Slot; person: WorkPerson; index: number }
  | { type: "error"; message: string };

/** 저장이 끝나기 전에 화면에 먼저 보여 줄 모습 */
function applyChange(people: People, change: Change): People {
  if (change.type === "remove") {
    const without = (list: People[Slot]) =>
      list.filter(({ name }) => name !== change.person.name);
    return { pm: without(people.pm), tf: without(people.tf) };
  }
  const list = [...people[change.slot]];
  list.splice(change.index ?? list.length, 0, {
    ...change.person,
    isSaving: true,
  });
  return { ...people, [change.slot]: list };
}

/** PM 이 이만큼 차면 PM 쪽 + 를 숨김 */
const MAX_PM = 2;

/**
 * 프로젝트의 PM · TF 를 사진과 이름으로. 넓은 화면은 시간축 7칸 중 PM 2칸 · TF 5칸이라 줄마다 세로로 맞습니다.
 * + 를 누르면 사람을 넣고, 사람을 누르면 뺄 수 있습니다. 시트에 저장되는 데 10초쯤 걸려서 화면을 먼저 바꾸고,
 * 저장하지 못하면 원래대로 돌아갑니다.
 */
export function WorkPeople({
  project,
  candidates,
  dict,
  className,
}: {
  project: WorkProject;
  candidates: WorkCandidate[];
  dict: Dictionary["work"];
  className?: string;
}) {
  const t = dict.edit;
  const [people, change] = useOptimistic<People, Change>(
    { pm: project.pm, tf: project.tf },
    applyChange,
  );
  const [isSaving, startSaving] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDListElement>(null);
  const addedRef = useRef("");

  // 저장 중에 창을 닫으면 아직 보내지 않은 것이 사라지므로 한 번 물어봄
  useEffect(() => {
    if (!isSaving) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [isSaving]);

  // 누른 사람이 사라지므로 초점을 되돌리기로 옮김
  useEffect(() => {
    if (notice?.type === "removed")
      undoRef.current?.focus({ preventScroll: true });
  }, [notice]);

  // 넣은 뒤 누른 버튼(되돌리기 · PM 이 다 찬 +)이 사라졌으면 초점을 넣은 사람으로 옮김
  useEffect(() => {
    if (!addedRef.current) return;
    const added = [
      ...(listRef.current?.querySelectorAll<HTMLElement>("[data-person]") ??
        []),
    ].find(({ dataset }) => dataset.person === addedRef.current);
    if (!added) return;
    addedRef.current = "";
    if (document.activeElement === document.body)
      added.querySelector("button")?.focus({ preventScroll: true });
  }, [people]);

  const save = (next: Change, send: () => Promise<WorkEditStatus>) =>
    startSaving(async () => {
      change(next);
      const status = await send().catch(() => "failed" as const);
      if (status === "ok" || status === "locked") return;
      startSaving(() =>
        setNotice({
          type: "error",
          message:
            status === "busy" || status === "invalid" ? t[status] : t.failed,
        }),
      );
    });

  const add = (slot: Slot, person: WorkPerson, index?: number) => {
    setNotice(null);
    addedRef.current = person.name;
    // 되돌릴 때는 원래 있던 칸 · 자리 · 역할 그대로
    const source = person.source ?? {
      cell: slot === "pm" ? ("projectLead" as const) : ("members" as const),
      at: undefined,
      role: person.role,
    };
    save({ type: "add", slot, person, index }, () =>
      addPerson({ project: project.id, person: person.id, ...source }),
    );
  };

  const remove = (slot: Slot, person: WorkPerson, index: number) => {
    setNotice({ type: "removed", slot, person, index });
    save({ type: "remove", person }, () =>
      removePerson({ project: project.id, person: person.id }),
    );
  };

  const taken = new Set([...people.pm, ...people.tf].map(({ name }) => name));
  const available = candidates.filter(({ name }) => !taken.has(name));

  return (
    <div className={className}>
      <dl
        ref={listRef}
        className={classNames("grid gap-x-10 gap-y-3 lg:grid-cols-7")}
      >
        {(["pm", "tf"] as const).map((slot) => (
          <div
            key={slot}
            className={classNames(
              "min-w-0",
              slot === "pm" ? "lg:col-span-2" : "lg:col-span-5",
              "flex gap-3",
            )}
          >
            <dt
              className={classNames(
                "w-6 shrink-0",
                "text-sm leading-8 text-black/65",
              )}
            >
              {dict[slot]}
            </dt>
            <dd className={classNames("min-w-0")}>
              <ul className={classNames("flex flex-wrap gap-x-4 gap-y-2")}>
                {people[slot].length === 0 ? (
                  <li className={classNames("text-sm leading-8 text-black/65")}>
                    {dict.undecided}
                  </li>
                ) : null}
                {people[slot].map((person, index) => (
                  <li
                    key={`${person.name}-${index}`}
                    data-person={person.name}
                    className={classNames("min-w-0", {
                      "opacity-50": person.isSaving,
                    })}
                  >
                    <PersonButton
                      person={person}
                      note={person.role || (person.isLead ? dict.lead : "")}
                      where={`${project.name}, ${dict[slot]}`}
                      dict={t}
                      onRemove={() => remove(slot, person, index)}
                    />
                  </li>
                ))}
                {slot === "tf" || people.pm.length < MAX_PM ? (
                  <li>
                    <WorkPopover
                      trigger={<PlusIcon />}
                      aria-label={t.addTo
                        .replace("{project}", project.name)
                        .replace("{role}", dict[slot])}
                      label={t.addTitle.replace("{role}", dict[slot])}
                      triggerClassName={classNames(
                        "size-8",
                        "grid place-items-center",
                        // 이름보다 눈에 띄지 않게 연하게 두고, 올리거나 초점이 오면 또렷하게
                        "rounded-full bg-black/[0.02] before:absolute before:-inset-1.5 hover:bg-black hover:text-white focus-visible:text-black aria-expanded:bg-black aria-expanded:text-white",
                        "text-black/33",
                      )}
                      className="w-80"
                      onShow={(popover) => {
                        // 터치 화면에서는 키보드가 목록을 가리므로 바로 띄우지 않음
                        if (window.matchMedia("(hover: hover)").matches)
                          popover.querySelector("input")?.focus();
                      }}
                    >
                      {(close) => (
                        <AddPerson
                          title={t.addTitle.replace("{role}", dict[slot])}
                          candidates={available}
                          taken={taken}
                          dict={t}
                          onAdd={(person) => {
                            close();
                            add(slot, person);
                          }}
                        />
                      )}
                    </WorkPopover>
                  </li>
                ) : null}
              </ul>
            </dd>
          </div>
        ))}
      </dl>

      <div
        aria-live="polite"
        className={classNames(
          "flex flex-wrap items-center gap-x-4 gap-y-1",
          { "mt-3": notice || isSaving },
          "text-sm leading-6",
        )}
      >
        {notice?.type === "removed" ? (
          <span className={classNames("flex flex-wrap items-center gap-x-3")}>
            {t.removed.replace("{name}", notice.person.name)}
            <button
              ref={undoRef}
              type="button"
              onClick={() => add(notice.slot, notice.person, notice.index)}
              className={classNames(
                "relative h-8",
                "px-3",
                "rounded-lg bg-black/[0.05] outline-offset-2 transition-[background-color,scale] duration-150 before:absolute before:-inset-1.5 hover:bg-black/10 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple motion-reduce:transition-none",
                "font-medium",
              )}
            >
              {t.undo}
            </button>
          </span>
        ) : null}
        {notice?.type === "error" ? (
          <span className={classNames("text-red-700")}>{notice.message}</span>
        ) : null}
        {isSaving ? (
          <span
            className={classNames("flex items-center gap-2", "text-black/65")}
          >
            <Spinner size="sm" label="" />
            {t.saving}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** 사진 · 이름 · 비고. 누르면 빼기 창 */
function PersonButton({
  person,
  note,
  where,
  dict,
  onRemove,
}: {
  person: WorkPerson;
  note: string;
  where: string;
  dict: Dictionary["work"]["edit"];
  onRemove: () => void;
}) {
  return (
    <WorkPopover
      trigger={<PersonLabel person={person} note={note} />}
      label={person.name}
      triggerClassName={classNames(
        "max-w-full",
        "flex items-center gap-2",
        // 사진 자리는 그대로 두고 누르는 면만 넓힘
        "rounded-lg before:absolute before:-inset-x-2 before:-inset-y-1.5 before:rounded-lg before:transition-colors before:duration-150 hover:before:bg-black/[0.05] aria-expanded:before:bg-black/[0.05]",
        "text-left",
      )}
      className="w-64"
    >
      {(close) => (
        <div className={classNames("flex flex-col gap-4", "p-4")}>
          <div>
            <p className={classNames("text-base leading-snug font-medium")}>
              {person.name}
            </p>
            <p
              className={classNames(
                "mt-0.5",
                "line-clamp-2 text-sm leading-snug text-black/65",
              )}
            >
              {where}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              close();
              onRemove();
            }}
            className={classNames(
              "h-11 w-full",
              "rounded-lg bg-red-700/[0.07] outline-offset-2 transition-[background-color,color,scale] duration-150 hover:bg-red-700 hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple motion-reduce:transition-none",
              "text-sm font-medium text-red-700",
            )}
          >
            {dict.remove}
          </button>
        </div>
      )}
    </WorkPopover>
  );
}

function PersonLabel({
  person,
  note,
}: {
  person: Pick<WorkPerson, "name" | "image">;
  note: string;
}) {
  return (
    <>
      <span
        aria-hidden
        className={classNames(
          "relative size-8 shrink-0",
          "grid place-items-center",
          "overflow-hidden rounded-full bg-black/10",
          "text-xs text-black/65",
        )}
      >
        {person.image ? (
          // People 카드(3:4)와 같은 크롭에서 얼굴이 있는 위쪽만
          <span
            className={classNames("aspect-3/4", "absolute inset-x-0 top-0")}
          >
            <CroppedImage src={person.image} alt="" />
          </span>
        ) : (
          person.name.slice(0, 1)
        )}
      </span>
      <span
        className={classNames("relative min-w-0", "leading-tight break-keep")}
      >
        <span className={classNames("block text-sm leading-tight")}>
          {person.name}
        </span>
        {note ? (
          <span
            className={classNames("block text-xs leading-tight text-black/65")}
          >
            {note}
          </span>
        ) : null}
      </span>
    </>
  );
}

/** 이름을 찾아 고르거나, 목록에 없으면 새로 적어 넣는 창 */
function AddPerson({
  title,
  candidates,
  taken,
  dict,
  onAdd,
}: {
  title: string;
  candidates: WorkCandidate[];
  /** 이미 이 프로젝트에 있는 이름 */
  taken: Set<string>;
  dict: Dictionary["work"]["edit"];
  onAdd: (person: WorkPerson) => void;
}) {
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const addRef = useRef<HTMLButtonElement>(null);
  const name = query.trim().replace(/\s+/g, " ");
  const found = candidates.filter((person) =>
    `${person.name} ${person.id} ${person.role}`
      .toLowerCase()
      .includes(name.toLowerCase()),
  );
  // 숫자나 기호만 적은 것은 이름으로 받지 않음 (시트가 날짜로 바꿔 버림)
  const isNew =
    /\p{L}/u.test(name) &&
    !taken.has(name) &&
    !candidates.some((person) => person.name === name);

  const already = name
    ? [...taken].filter((person) =>
        person.toLowerCase().includes(name.toLowerCase()),
      )
    : [];

  // Enter: 한 명만 남았으면 그 사람. 새 이름은 덜 친 채로 들어가지 않게 추가 버튼으로 옮겨만 감
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (found.length === 1 && found[0]) onAdd(found[0]);
    else addRef.current?.focus();
  };

  const field = classNames(
    "h-11 w-full",
    "px-3",
    "rounded-lg bg-black/[0.06] outline-offset-0 focus-visible:outline-2 focus-visible:outline-purple",
    "text-base placeholder:text-black/55",
  );

  return (
    <form onSubmit={submit} className={classNames("flex flex-col")}>
      <div className={classNames("flex flex-col gap-3", "p-4 pb-3")}>
        <p className={classNames("text-base leading-snug font-medium")}>
          {title}
        </p>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={dict.search}
          placeholder={dict.search}
          maxLength={40}
          autoComplete="off"
          spellCheck={false}
          className={classNames(
            field,
            "[&::-webkit-search-cancel-button]:hidden",
          )}
        />
      </div>
      {found.length > 0 ? (
        <ul
          className={classNames(
            "max-h-64",
            "overflow-y-auto overscroll-contain",
            "px-2 pb-2",
          )}
        >
          {found.map((person) => (
            <li key={person.name}>
              <button
                type="button"
                onClick={() => onAdd({ ...person })}
                className={classNames(
                  "min-h-11 w-full",
                  "flex items-center gap-3",
                  "px-2 py-1.5",
                  "rounded-lg -outline-offset-2 hover:bg-black/[0.05] active:bg-black/10 focus-visible:outline-2 focus-visible:outline-purple",
                  "text-left",
                )}
              >
                <PersonLabel person={person} note={person.role} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p
        aria-live="polite"
        className={classNames(
          { "px-4 pb-3": found.length === 0 },
          "text-sm leading-snug text-black/65",
        )}
      >
        {found.length > 0
          ? null
          : already.length > 0
            ? dict.already.replace("{name}", already.join(", "))
            : dict.noMatch}
      </p>
      {isNew ? (
        <div className={classNames("flex flex-col gap-3", "p-4 pt-0")}>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            aria-label={dict.note}
            placeholder={dict.note}
            maxLength={40}
            autoComplete="off"
            className={field}
          />
          <Button
            ref={addRef}
            size="lg"
            block
            onClick={() =>
              onAdd({ id: name, name, role: note.trim(), image: null })
            }
            className={classNames(
              "outline-offset-2 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-purple",
            )}
          >
            <span className={classNames("truncate")}>
              {dict.addNew.replace("{name}", name)}
            </span>
          </Button>
        </div>
      ) : null}
      <button type="submit" hidden aria-hidden tabIndex={-1} />
    </form>
  );
}

export function PlusIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 14 14"
      className={classNames("size-3.5", "relative")}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M7 2v10M2 7h10" />
    </svg>
  );
}
