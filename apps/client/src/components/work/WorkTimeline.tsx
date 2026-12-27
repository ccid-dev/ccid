import { CroppedImage } from "@repo/blocks";
import classNames from "classnames";
import type { Dictionary, Locale } from "@/i18n";
import {
  daysBetween,
  type WorkGroup,
  type WorkPerson,
  type WorkProject,
} from "@/libs/work";
import { WorkBar } from "./WorkBar";
import { WorkContacts } from "./WorkContacts";
import { WorkPlanning } from "./WorkPlanning";

const GROUPS: WorkGroup[] = [
  "active",
  "contact",
  "upcoming",
  "planning",
  "done",
];

/** 시간축이 오늘 앞뒤로 최대 몇 달까지 넓어질지 (날짜를 잘못 적은 줄 하나가 축을 늘리지 않게) */
const MAX_MONTHS = 12;

type Axis = {
  start: string;
  days: number;
  months: { key: string; left: number; label: string }[];
};

const monthStart = (day: string, offset = 0) => {
  const [year = 0, month = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10);
};

/** 모든 구역이 함께 쓰는 시간축: 가장 이른 시작 달 ~ 가장 늦은 종료 달 */
function buildAxis(projects: WorkProject[], day: string, locale: Locale): Axis {
  const dates = projects
    .flatMap(({ start, end }) => [start, end])
    .filter(Boolean)
    .concat(day)
    .sort();
  const floor = monthStart(day, -MAX_MONTHS);
  const ceil = monthStart(day, MAX_MONTHS);
  const first = monthStart(dates[0] ?? day);
  const last = monthStart(dates.at(-1) ?? day, 1);
  const start = first < floor ? floor : first;
  const end = last > ceil ? ceil : last;
  const days = daysBetween(start, end);

  const months: Axis["months"] = [];
  for (let at = start; at < end; at = monthStart(at, 1)) {
    const isYearStart = at === start || at.slice(5, 7) === "01";
    months.push({
      key: at,
      left: (daysBetween(start, at) / days) * 100,
      label: new Intl.DateTimeFormat(locale, {
        month: "short",
        ...(isYearStart ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }).format(new Date(at)),
    });
  }
  return { start, days, months };
}

const position = (axis: Axis, day: string) =>
  Math.max(0, Math.min(100, (daysBetween(axis.start, day) / axis.days) * 100));

/**
 * 내부용 진행 현황. 사이트의 10칸 틀에서 왼쪽 2칸 = 이름, 가운데 7칸 = 시간축, 오른쪽 1칸 = 지금 상태.
 * 진행 중인 프로젝트만 보라색으로 채워서, 오늘 선까지 얼마나 왔는지 먼저 보이게 합니다.
 * 좁은 화면은 시간축 대신 프로젝트마다 자기 기간의 막대 하나.
 * 줄을 누르면 정식 제목 · 기간 · 참여한 사람이 펼쳐집니다.
 * 날짜가 아직 없는 프로젝트(planning)는 막대 대신 구분별 팀 구성 목록으로 보여 줍니다. (WorkPlanning)
 * 프로젝트 전에 연락 중인 곳(contact)은 회사별 담당 부서 목록입니다. (WorkContacts)
 */
export function WorkTimeline({
  projects,
  day,
  locale,
  dict,
}: {
  projects: WorkProject[];
  day: string;
  locale: Locale;
  dict: Dictionary["work"];
}) {
  const axis = buildAxis(projects, day, locale);
  const now = position(axis, day);

  return (
    <div className={classNames("flex flex-col gap-20 md:gap-28")}>
      {GROUPS.map((group) => {
        const items = projects
          .filter((project) => project.group === group)
          // 끝난 것은 최근에 끝난 순, 나머지는 먼저 끝나는 순 (기간이 없으면 맨 뒤)
          .sort((a, b) =>
            group === "done"
              ? b.end.localeCompare(a.end)
              : (a.end || "9999").localeCompare(b.end || "9999"),
          );
        if (items.length === 0) return null;
        if (group === "contact")
          return <WorkContacts key={group} projects={items} dict={dict} />;
        if (group === "planning")
          return <WorkPlanning key={group} projects={items} dict={dict} />;
        return (
          <section
            key={group}
            aria-labelledby={`work-${group}`}
            className={classNames("relative")}
          >
            <div
              className={classNames(
                "grid items-start lg:grid-cols-10 lg:gap-x-10",
                "pb-4 lg:pb-8",
              )}
            >
              <h2
                id={`work-${group}`}
                className={classNames(
                  "lg:col-span-2",
                  "font-neuehaas text-2xl leading-tight",
                )}
              >
                {dict.groups[group]}{" "}
                <span className={classNames("text-sub")}>{items.length}</span>
              </h2>
              <div
                aria-hidden
                className={classNames(
                  "relative h-6 max-lg:hidden lg:col-span-7",
                  "text-xs text-sub",
                )}
              >
                {axis.months.map((month) => (
                  <span
                    key={month.key}
                    className={classNames("absolute top-2 whitespace-nowrap")}
                    style={{ left: `${month.left}%` }}
                  >
                    {month.label}
                  </span>
                ))}
              </div>
            </div>

            <ul className={classNames("relative flex flex-col gap-2")}>
              {items.map((project) => (
                <li key={project.id} className={classNames("group/item")}>
                  <WorkRow
                    project={project}
                    axis={axis}
                    day={day}
                    locale={locale}
                    dict={dict}
                  />
                </li>
              ))}
            </ul>

            {/* 오늘: 구역의 모든 줄을 지나는 한 줄 (막대 위, 클릭은 통과) */}
            <div
              aria-hidden
              className={classNames(
                "pointer-events-none absolute inset-x-0 top-9 bottom-0",
                "grid grid-cols-10 gap-x-10 max-lg:hidden",
              )}
            >
              <div className={classNames("relative col-span-7 col-start-3")}>
                <span
                  className={classNames(
                    "absolute inset-y-0 w-0.5 -translate-x-1/2",
                    "rounded-full bg-black",
                  )}
                  style={{ left: `${now}%` }}
                />
                <span
                  className={classNames(
                    "absolute top-0 -translate-x-1/2",
                    "px-2 py-1",
                    "rounded-lg bg-black",
                    "text-xs leading-none whitespace-nowrap text-white",
                  )}
                  style={{ left: `${now}%` }}
                >
                  {dict.today}
                </span>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function WorkRow({
  project,
  axis,
  day,
  locale,
  dict,
}: {
  project: WorkProject;
  axis: Axis;
  day: string;
  locale: Locale;
  dict: Dictionary["work"];
}) {
  const { group, start, end, percent } = project;
  const isActive = group === "active";
  const hasPeriod = Boolean(start && end);
  const left = hasPeriod ? position(axis, start) : 0;
  const width = hasPeriod ? position(axis, end) - left : 0;
  const lead = project.leads.map((person) => person.name).join(", ");

  const formatDay = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(value));
  const period = hasPeriod
    ? `${formatDay(start)} – ${formatDay(end)}`
    : dict.noPeriod;

  const status = isActive
    ? end
      ? `${daysBetween(day, end)}${dict.daysLeft}`
      : dict.noPeriod
    : group === "done"
      ? dict.ended
      : !start
        ? dict.noPeriod
        : start > day
          ? `${daysBetween(day, start)}${dict.startsIn}`
          : dict.preparing;

  return (
    <details className={classNames("group/row")}>
      <summary
        className={classNames(
          "grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 lg:grid-cols-10 lg:gap-x-10",
          "py-3 lg:py-2",
          "cursor-pointer list-none rounded-lg outline-offset-4 focus-visible:outline-2 focus-visible:outline-purple [&::-webkit-details-marker]:hidden",
        )}
      >
        <span className={classNames("min-w-0 lg:col-span-2")}>
          <span
            className={classNames(
              "block",
              "text-base leading-snug font-medium break-words",
              "underline-offset-4 group-hover/row:underline",
              { "text-sub": group === "done" },
            )}
          >
            {project.name}
          </span>
          {lead ? (
            <span className={classNames("mt-0.5 block", "text-sm text-sub")}>
              {lead}
            </span>
          ) : null}
        </span>

        {/* 넓은 화면: 시간축 위의 기간 */}
        <span
          className={classNames(
            "relative block h-11 max-lg:hidden lg:col-span-7",
            "rounded-lg bg-black/[0.03] transition-colors duration-200 group-hover/row:bg-black/[0.06]",
          )}
        >
          {hasPeriod ? (
            <span
              className={classNames(
                "absolute inset-y-0 min-w-2",
                "overflow-hidden rounded-lg",
                isActive
                  ? "bg-purple/20"
                  : group === "upcoming"
                    ? "bg-purple/10"
                    : "bg-black/10",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            >
              {isActive && percent !== null ? (
                <WorkBar percent={percent} className="bg-purple" />
              ) : null}
            </span>
          ) : null}
        </span>

        <span className={classNames("text-right lg:text-left")}>
          {isActive && percent !== null ? (
            <span
              className={classNames(
                "block",
                "font-neuehaas text-xl leading-none tabular-nums",
              )}
            >
              {percent}%
            </span>
          ) : null}
          <span
            className={classNames(
              "block",
              { "mt-1": isActive },
              "text-sm whitespace-nowrap text-sub",
            )}
          >
            {status}
          </span>
        </span>

        {/* 좁은 화면: 자기 기간의 막대 하나 */}
        {isActive && percent !== null ? (
          <span
            className={classNames(
              "relative block h-2 lg:hidden",
              "col-span-2",
              "overflow-hidden rounded-full bg-purple/20",
            )}
          >
            <WorkBar percent={percent} className="bg-purple" />
          </span>
        ) : null}
      </summary>

      <div
        className={classNames(
          "grid lg:grid-cols-10 lg:gap-x-10",
          "transition-opacity duration-300 starting:opacity-0",
        )}
      >
        <div
          className={classNames(
            "lg:col-span-7 lg:col-start-3",
            // z-10: 오늘 선이 펼친 면 위를 지나가지 않게
            "relative z-10 flex flex-col gap-6",
            "mb-6 p-5 group-last/item:mb-0 md:p-6",
            "rounded-2xl bg-[#f1f0f3]",
          )}
        >
          <div>
            {project.fullName ? (
              <p className={classNames("max-w-2xl", "text-base leading-snug")}>
                {project.fullName}
              </p>
            ) : null}
            {project.partner ? (
              <p className={classNames("mt-1", "text-sm text-black/65")}>
                {project.partner}
              </p>
            ) : null}
            <p
              className={classNames("text-sm text-black/65", {
                "mt-1": project.fullName || project.partner,
              })}
            >
              {period}
            </p>
          </div>
          {project.leads.length > 0 ? (
            <People title={dict.lead} people={project.leads} />
          ) : null}
          {project.members.length > 0 ? (
            <People title={dict.members} people={project.members} />
          ) : (
            <p className={classNames("text-sm text-black/65")}>
              {dict.noMembers}
            </p>
          )}
        </div>
      </div>
    </details>
  );
}

function People({ title, people }: { title: string; people: WorkPerson[] }) {
  return (
    <div>
      <h3 className={classNames("mb-3", "text-sm font-medium")}>{title}</h3>
      <ul
        className={classNames(
          "grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {people.map((person, index) => (
          <li
            key={`${person.name}-${index}`}
            className={classNames("flex items-center gap-3", "min-w-0")}
          >
            <span
              aria-hidden
              className={classNames(
                "relative size-9 shrink-0",
                "grid place-items-center",
                "overflow-hidden rounded-full bg-black/10",
                "text-sm text-black/65",
              )}
            >
              {person.image ? (
                // 작은 동그라미에는 크롭 정보(#crop=) 대신 얼굴 높이에 맞춤
                <CroppedImage
                  src={person.image.split("#")[0] ?? person.image}
                  alt=""
                  className="object-[50%_30%]"
                />
              ) : (
                person.name.slice(0, 1)
              )}
            </span>
            <span className={classNames("min-w-0", "text-sm leading-snug")}>
              <span className={classNames("block")}>{person.name}</span>
              {person.role ? (
                <span className={classNames("block text-black/65")}>
                  {person.role}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
