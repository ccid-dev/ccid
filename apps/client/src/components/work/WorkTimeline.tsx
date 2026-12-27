import classNames from "classnames";
import type { ReactNode } from "react";
import type { Dictionary, Locale } from "@/i18n";
import {
  daysBetween,
  type WorkCandidate,
  type WorkDeadline,
  type WorkGroup,
  type WorkProject,
} from "@/libs/work";
import { WorkBar } from "./WorkBar";
import { WorkContacts } from "./WorkContacts";
import { WorkPeople } from "./WorkPeople";

const GROUPS: WorkGroup[] = [
  "active",
  "contact",
  "upcoming",
  "planning",
  "done",
];

/** 시간축이 오늘 앞뒤로 최대 몇 달까지 넓어질지 (날짜를 잘못 적은 줄 하나가 축을 늘리지 않게) */
const MAX_MONTHS = 12;

/** 구분 안의 프로젝트가 모두 이 주 수 안에 끝나면 달력을 월 대신 주차로 나눔 */
const MAX_WEEKS = 12;

type Axis = {
  unit: "month" | "week";
  start: string;
  days: number;
  /** top: 해 또는 주차, label: 달 이름 또는 그 주의 월요일 */
  ticks: { key: string; left: number; top: string; label: string }[];
};

const addDays = (day: string, days: number) => {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** 그 날이 든 주의 월요일 */
const weekStart = (day: string) =>
  addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

const monthStart = (day: string, offset = 0) => {
  const [year = 0, month = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10);
};

/** 모든 구역이 함께 쓰는 월별 시간축: 가장 이른 시작 달 ~ 가장 늦은 달 */
function buildMonthAxis(
  projects: WorkProject[],
  day: string,
  locale: Locale,
): Axis {
  const dates = projects
    .flatMap(({ start, end, startFrom, deadline }) => [
      start,
      end,
      deadline?.date,
      // 끝을 모르는 프로젝트는 시작한 다음 달까지 자리를 둠 (흐려지는 막대가 보이게)
      startFrom && monthStart(startFrom, 1),
    ])
    .filter((date) => date !== undefined && date !== "")
    .concat(day)
    .sort();
  const floor = monthStart(day, -MAX_MONTHS);
  const ceil = monthStart(day, MAX_MONTHS);
  const first = monthStart(dates[0] ?? day);
  const last = monthStart(dates.at(-1) ?? day, 1);
  const start = first < floor ? floor : first;
  const end = last > ceil ? ceil : last;
  const days = daysBetween(start, end);
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  });

  const ticks: Axis["ticks"] = [];
  for (let at = start; at < end; at = monthStart(at, 1)) {
    const isYearStart = at === start || at.slice(5, 7) === "01";
    ticks.push({
      key: at,
      left: (daysBetween(start, at) / days) * 100,
      top: isYearStart ? at.slice(0, 4) : "",
      label: monthName.format(new Date(at)),
    });
  }
  return { unit: "month", start, days, ticks };
}

/** 짧은 프로젝트끼리만 쓰는 주차별 시간축. 기간이 없거나 긴 프로젝트가 섞여 있으면 null */
function buildWeekAxis(
  projects: WorkProject[],
  dict: Dictionary["work"],
): Axis | null {
  if (projects.some(({ start, end }) => !start || !end)) return null;
  const start = weekStart(projects.map((project) => project.start).sort()[0]!);
  const last = projects
    .map((project) => project.end)
    .sort()
    .at(-1)!;
  const days = daysBetween(start, addDays(weekStart(last), 7));
  const weeks = days / 7;
  if (weeks < 1 || weeks > MAX_WEEKS) return null;
  return {
    unit: "week",
    start,
    days,
    ticks: Array.from({ length: weeks }, (_, index) => {
      const monday = addDays(start, index * 7);
      const [, month, date] = monday.split("-").map(Number);
      return {
        key: monday,
        left: (index / weeks) * 100,
        top: dict.week.replace("{n}", String(index + 1)),
        label: `${month}/${date}`,
      };
    }),
  };
}

const isOnAxis = (axis: Axis, day: string) =>
  day >= axis.start && day < addDays(axis.start, axis.days);

/** "데드라인 1월 7일" · "데드라인 1월 말" */
function deadlineLabel(
  { date, isMonthEnd, note }: WorkDeadline,
  locale: Locale,
  dict: Dictionary["work"],
) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
      new Date(date),
    );
  return dict.deadline.replace(
    "{date}",
    !date
      ? note
      : isMonthEnd
        ? dict.monthEnd.replace("{month}", format({ month: "short" }))
        : format({ month: "short", day: "numeric" }),
  );
}

/** 주 사이를 4px 비워서 한 주가 한 칸으로 보이게 */
const weekGaps = (axis: Axis) =>
  axis.unit === "week"
    ? `linear-gradient(to right, ${["#000 0"]
        .concat(
          axis.ticks
            .slice(1)
            .map(
              ({ left }) =>
                `#000 calc(${left}% - 2px), transparent calc(${left}% - 2px), transparent calc(${left}% + 2px), #000 calc(${left}% + 2px)`,
            ),
        )
        .concat("#000 100%")
        .join(", ")})`
    : undefined;

const position = (axis: Axis, day: string) =>
  Math.max(0, Math.min(100, (daysBetween(axis.start, day) / axis.days) * 100));

/**
 * 내부용 진행 현황. 사이트의 10칸 틀에서 왼쪽 2칸 = 이름, 가운데 7칸 = 시간축과 그 아래 PM · TF, 오른쪽 1칸 = 지금 상태.
 * 진행 중인 프로젝트만 보라색으로 채워서, 오늘 선까지 얼마나 왔는지 먼저 보이게 합니다.
 * 날짜가 아직 없는 프로젝트(planning)도 같은 줄로 보여 줍니다. 시작 시기만 알면 거기서 흐려지는 막대, 모르면 빈 시간축.
 * 자체 프로젝트처럼 짧은 것끼리 묶인 구분은 달력이 주차별로 나뉩니다. (MAX_WEEKS)
 * 좁은 화면은 월별 시간축 대신 진행 중인 프로젝트마다 자기 기간의 막대 하나. 주차별 시간축은 그대로 보입니다.
 * 프로젝트 전에 연락 중인 곳(contact)은 회사 · 부서 목록입니다. (WorkContacts)
 * 데드라인이 있으면 시간축의 그 날에 빨간 선과 날짜를 적습니다.
 */
export function WorkTimeline({
  projects,
  candidates,
  day,
  locale,
  dict,
}: {
  projects: WorkProject[];
  /** 프로젝트에 넣을 수 있는 사람 */
  candidates: WorkCandidate[];
  day: string;
  locale: Locale;
  dict: Dictionary["work"];
}) {
  const monthAxis = buildMonthAxis(projects, day, locale);
  const axisOf = (items: WorkProject[]) =>
    buildWeekAxis(items, dict) ?? monthAxis;
  const rows = (items: WorkProject[], heading: "h3" | "h4") => (
    <ul className={classNames("flex flex-col gap-10 lg:gap-12")}>
      {items.map((project) => (
        <WorkRow
          key={project.id}
          project={project}
          candidates={candidates}
          heading={heading}
          axis={axisOf(items)}
          day={day}
          locale={locale}
          dict={dict}
        />
      ))}
    </ul>
  );

  return (
    <div className={classNames("flex flex-col gap-20 md:gap-28")}>
      {GROUPS.map((group) => {
        const items = projects
          .filter((project) => project.group === group)
          // 끝난 것은 최근에 끝난 순, 나머지는 먼저 끝나는 순 (기간이 없으면 시트 순서대로 맨 뒤)
          .sort((a, b) =>
            group === "done"
              ? b.end.localeCompare(a.end)
              : (a.end || "9999").localeCompare(b.end || "9999"),
          );
        if (items.length === 0) return null;
        if (group === "contact")
          return <WorkContacts key={group} projects={items} dict={dict} />;

        const title = (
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
        );

        // 구분이 없는 것은 구역 제목 옆에서 바로 시작. 예정(planning)만 구분이 없으면 '기타' 로 맨 뒤에
        const isPlanning = group === "planning";
        const plain = items.filter(({ category }) => !category);
        const categories = [...new Set(items.map(({ category }) => category))]
          .filter(Boolean)
          .concat(isPlanning && plain.length > 0 ? "" : [])
          .map((category) => ({
            category,
            items: items.filter((project) => project.category === category),
          }));
        const hasLead = !isPlanning && plain.length > 0;

        return (
          <section
            key={group}
            aria-labelledby={`work-${group}`}
            className={classNames(
              "flex flex-col",
              hasLead ? "gap-16" : "gap-8",
            )}
          >
            {hasLead ? (
              <div>
                <AxisHeader axis={axisOf(plain)} day={day} dict={dict}>
                  {title}
                </AxisHeader>
                {rows(plain, "h3")}
              </div>
            ) : (
              title
            )}
            {/* 줄이 많아서 구분마다 달 · 주차 이름을 다시 적음 */}
            {categories.length > 0 ? (
              <div className={classNames("flex flex-col gap-16")}>
                {categories.map((entry) => (
                  <div key={entry.category || "other"}>
                    <AxisHeader
                      axis={axisOf(entry.items)}
                      day={day}
                      dict={dict}
                    >
                      <h3
                        className={classNames(
                          "lg:col-span-2",
                          "text-base leading-snug text-sub",
                        )}
                      >
                        {entry.category || dict.otherCategory}
                      </h3>
                    </AxisHeader>
                    {rows(entry.items, "h4")}
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

/** 왼쪽에 제목, 오른쪽에 시간축의 이름(해 · 달 또는 주차 · 날짜)과 오늘 표시 */
function AxisHeader({
  axis,
  day,
  dict,
  children,
}: {
  axis: Axis;
  day: string;
  dict: Dictionary["work"];
  children: ReactNode;
}) {
  const isWeek = axis.unit === "week";
  const showToday = isOnAxis(axis, day);
  return (
    <div
      className={classNames(
        "grid gap-y-4 lg:grid-cols-10 lg:gap-x-10",
        "pb-5 lg:pb-2",
      )}
    >
      {children}
      <div
        aria-hidden
        className={classNames(
          "relative lg:col-span-7",
          showToday ? "h-16" : "h-9",
          { "max-lg:hidden": !isWeek },
          "text-xs leading-none whitespace-nowrap text-sub tabular-nums",
        )}
      >
        {axis.ticks.map((tick, index) => (
          <span
            key={tick.key}
            className={classNames("absolute top-0", "flex flex-col gap-1.5", {
              // 8주가 넘으면 좁은 화면에서 이름이 겹치므로 한 주씩 건너뜀
              "max-md:hidden": axis.ticks.length > 8 && index % 2 === 1,
            })}
            style={{ left: `${tick.left}%` }}
          >
            <span className={classNames("h-3 text-black")}>{tick.top}</span>
            <span>{tick.label}</span>
          </span>
        ))}
        {showToday ? (
          <span
            className={classNames(
              "absolute bottom-0 -translate-x-1/2",
              "px-2 py-1",
              "rounded-lg bg-black",
              "text-white",
            )}
            style={{ left: `${position(axis, day)}%` }}
          >
            {dict.today}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function WorkRow({
  project,
  candidates,
  heading: Heading,
  axis,
  day,
  locale,
  dict,
}: {
  project: WorkProject;
  candidates: WorkCandidate[];
  heading: "h3" | "h4";
  axis: Axis;
  day: string;
  locale: Locale;
  dict: Dictionary["work"];
}) {
  const { group, start, end, startFrom, percent, partner, deadline } = project;
  const isActive = group === "active";
  const hasPeriod = Boolean(start && end);
  const isWeek = axis.unit === "week";
  // 주차별 달력에서는 시작한 주 · 끝나는 주를 한 칸씩 다 채움
  const left = position(
    axis,
    isWeek ? weekStart(start) : start || startFrom || day,
  );
  const right = hasPeriod
    ? position(axis, isWeek ? addDays(weekStart(end), 7) : end)
    : 100;
  const width = right - left;
  const passed =
    width > 0
      ? Math.max(0, Math.min(100, ((position(axis, day) - left) / width) * 100))
      : 0;

  // 날짜 하나가 두 줄로 끊기지 않게 빈칸을 줄바꿈 없는 빈칸으로
  const formatDay = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" })
      .format(new Date(value))
      .replace(/ /g, "\u00a0");
  // 정식 제목에 회사 이름이 이미 있으면 협력기관은 적지 않음
  const details = [
    project.fullName,
    project.fullName?.includes(partner) ? "" : partner,
    start
      ? `${formatDay(start)} – ${end ? formatDay(end) : dict.undecided}`
      : "",
    isWeek
      ? dict.weeks.replace(
          "{n}",
          String((daysBetween(weekStart(start), weekStart(end)) + 7) / 7),
        )
      : "",
  ].filter(Boolean);

  const deadlineText = deadline ? deadlineLabel(deadline, locale, dict) : "";
  const deadlineLeft =
    deadline?.date && isOnAxis(axis, deadline.date)
      ? position(axis, deadline.date)
      : null;
  const isDeadlinePast = Boolean(deadline?.date && deadline.date < day);

  const status =
    group === "planning"
      ? project.startNote || dict.noPeriod
      : isActive
        ? end
          ? `${daysBetween(day, end)}${dict.daysLeft}`
          : dict.noEnd
        : group === "done"
          ? dict.ended
          : start
            ? `${daysBetween(day, start)}${dict.startsIn}`
            : dict.noPeriod;

  return (
    <li
      id={`work-${project.id}`}
      className={classNames(
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-3",
        // 제목이 여러 줄이어도 PM · TF 가 막대 바로 아래에 붙게 첫 줄 높이를 막대에 맞춤
        "lg:grid-cols-10 lg:grid-rows-[auto_1fr] lg:gap-x-10",
      )}
    >
      <div className={classNames("min-w-0 lg:col-span-2 lg:row-span-2")}>
        <Heading
          className={classNames(
            "lg:pt-1",
            "text-base leading-snug font-medium break-words",
            { "text-sub": group === "done" },
          )}
        >
          {project.name}
        </Heading>
        {details.map((detail) => (
          <p key={detail} className={classNames("text-sm text-sub")}>
            {detail}
          </p>
        ))}
        {/* 시간축에 적혀 있으면 넓은 화면에서는 읽어 주기만 함 */}
        {deadlineText ? (
          <p
            className={classNames(
              { "lg:sr-only": deadlineLeft !== null },
              "text-sm",
              isDeadlinePast ? "text-sub" : "text-red-800",
            )}
          >
            {deadlineText}
          </p>
        ) : null}
      </div>

      {/* 시간축 위의 기간. 좁은 화면에서는 주차별일 때만 */}
      <div
        aria-hidden
        className={classNames(
          "relative h-8 lg:col-span-7",
          isWeek ? "max-lg:order-1 max-lg:col-span-2" : "max-lg:hidden",
          "overflow-hidden rounded-lg",
        )}
      >
        <span
          className={classNames("absolute inset-0", "bg-black/[0.03]")}
          style={{ maskImage: weekGaps(axis) }}
        >
          {hasPeriod ? (
            <span
              className={classNames(
                "absolute inset-y-0 min-w-2",
                "overflow-hidden rounded-lg",
                group === "done" ? "bg-black/10" : "bg-purple/20",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            >
              {isActive ? (
                <WorkBar percent={passed} className="bg-purple" />
              ) : null}
            </span>
          ) : start || startFrom ? (
            // 끝을 모르는 기간은 오른쪽으로 흐려짐
            <span
              className={classNames(
                "absolute inset-y-0",
                "rounded-l-lg bg-linear-to-r from-purple/25 to-transparent",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          ) : null}
        </span>
        {isOnAxis(axis, day) ? (
          <span
            className={classNames(
              "absolute inset-y-0 w-0.5 -translate-x-1/2",
              "bg-black",
            )}
            style={{ left: `${position(axis, day)}%` }}
          />
        ) : null}
        {deadlineLeft !== null ? (
          <span
            className={classNames(
              "absolute inset-y-0",
              "flex items-center gap-2",
              // 오른쪽 끝에 가까우면 글자를 선 왼쪽에
              { "-translate-x-full flex-row-reverse": deadlineLeft > 80 },
              "text-xs whitespace-nowrap",
              // 보라색 막대 위에서도 읽히게 한 단계 진한 빨강
              isDeadlinePast ? "text-black/65" : "text-red-800",
            )}
            style={{ left: `${deadlineLeft}%` }}
          >
            <span className={classNames("h-full w-0.5", "bg-current")} />
            {deadlineText}
          </span>
        ) : null}
      </div>

      <div className={classNames("text-right lg:row-span-2 lg:text-left")}>
        {isActive && percent !== null ? (
          <p
            className={classNames(
              "font-neuehaas text-xl leading-snug tabular-nums lg:leading-8",
            )}
          >
            {percent}%
          </p>
        ) : null}
        <p
          className={classNames(
            "text-sm leading-6 whitespace-nowrap text-sub",
            { "lg:leading-8": !isActive },
          )}
        >
          {status}
        </p>
        {group === "planning" && project.startNote ? (
          <p
            className={classNames(
              "text-sm leading-6 whitespace-nowrap text-sub",
            )}
          >
            {dict.plannedStart}
          </p>
        ) : null}
      </div>

      {/* 좁은 화면: 자기 기간의 막대 하나 */}
      {isActive && !isWeek && percent !== null ? (
        <div
          aria-hidden
          className={classNames(
            "relative col-span-2 h-2 lg:hidden",
            "overflow-hidden rounded-full bg-purple/20",
          )}
        >
          <WorkBar percent={percent} className="bg-purple" />
        </div>
      ) : null}

      <WorkPeople
        project={project}
        candidates={candidates}
        dict={dict}
        className="col-span-2 max-lg:order-2 lg:col-span-7 lg:col-start-3"
      />
    </li>
  );
}
