import classNames from "classnames";
import type { Dictionary, Locale } from "@/i18n";
import { daysBetween, type WorkGroup, type WorkProject } from "@/libs/work";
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

type Axis = {
  start: string;
  days: number;
  months: { key: string; left: number; label: string; year: string }[];
};

const monthStart = (day: string, offset = 0) => {
  const [year = 0, month = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1))
    .toISOString()
    .slice(0, 10);
};

/** 모든 구역이 함께 쓰는 시간축: 가장 이른 시작 달 ~ 가장 늦은 달 */
function buildAxis(projects: WorkProject[], day: string, locale: Locale): Axis {
  const dates = projects
    .flatMap(({ start, end, startFrom }) => [
      start,
      end,
      // 끝을 모르는 프로젝트는 시작한 다음 달까지 자리를 둠 (흐려지는 막대가 보이게)
      startFrom && monthStart(startFrom, 1),
    ])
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
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  });

  const months: Axis["months"] = [];
  for (let at = start; at < end; at = monthStart(at, 1)) {
    const isYearStart = at === start || at.slice(5, 7) === "01";
    months.push({
      key: at,
      left: (daysBetween(start, at) / days) * 100,
      label: monthName.format(new Date(at)),
      year: isYearStart ? at.slice(0, 4) : "",
    });
  }
  return { start, days, months };
}

const position = (axis: Axis, day: string) =>
  Math.max(0, Math.min(100, (daysBetween(axis.start, day) / axis.days) * 100));

/**
 * 내부용 진행 현황. 사이트의 10칸 틀에서 왼쪽 2칸 = 이름, 가운데 7칸 = 시간축과 그 아래 PM · TF, 오른쪽 1칸 = 지금 상태.
 * 진행 중인 프로젝트만 보라색으로 채워서, 오늘 선까지 얼마나 왔는지 먼저 보이게 합니다.
 * 날짜가 아직 없는 프로젝트(planning)도 같은 줄로 보여 줍니다. 시작 시기만 알면 거기서 흐려지는 막대, 모르면 빈 시간축.
 * 좁은 화면은 시간축 대신 진행 중인 프로젝트마다 자기 기간의 막대 하나.
 * 프로젝트 전에 연락 중인 곳(contact)은 회사 · 부서 목록입니다. (WorkContacts)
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
  const rows = (items: WorkProject[], heading: "h3" | "h4") => (
    <ul className={classNames("flex flex-col gap-10 lg:gap-12")}>
      {items.map((project) => (
        <WorkRow
          key={project.id}
          project={project}
          heading={heading}
          axis={axis}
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

        if (group !== "planning")
          return (
            <section key={group} aria-labelledby={`work-${group}`}>
              <div
                className={classNames(
                  "grid lg:grid-cols-10 lg:gap-x-10",
                  "pb-6 lg:pb-2",
                )}
              >
                {title}
                <AxisLabels axis={axis} day={day} dict={dict} />
              </div>
              {rows(items, "h3")}
            </section>
          );

        // 구분은 시트에 나온 순서대로, 구분이 없는 것은 맨 뒤. 줄이 많아서 구분마다 달 이름을 다시 적음
        const categories = [...new Set(items.map(({ category }) => category))]
          .filter(Boolean)
          .concat("")
          .map((category) => ({
            category,
            items: items.filter((project) => project.category === category),
          }))
          .filter((entry) => entry.items.length > 0);
        return (
          <section key={group} aria-labelledby={`work-${group}`}>
            {title}
            <div className={classNames("mt-8", "flex flex-col gap-16")}>
              {categories.map((entry) => (
                <div key={entry.category || "other"}>
                  <div
                    className={classNames(
                      "grid lg:grid-cols-10 lg:gap-x-10",
                      "pb-5 lg:pb-2",
                    )}
                  >
                    <h3
                      className={classNames(
                        "lg:col-span-2",
                        "text-base leading-snug text-sub",
                      )}
                    >
                      {entry.category || dict.otherCategory}
                    </h3>
                    <AxisLabels axis={axis} day={day} dict={dict} />
                  </div>
                  {rows(entry.items, "h4")}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** 시간축의 해 · 달 이름과 오늘 표시 (넓은 화면) */
function AxisLabels({
  axis,
  day,
  dict,
}: {
  axis: Axis;
  day: string;
  dict: Dictionary["work"];
}) {
  return (
    <div
      aria-hidden
      className={classNames(
        "relative h-16 max-lg:hidden lg:col-span-7",
        "text-xs leading-none whitespace-nowrap text-sub",
      )}
    >
      {axis.months.map((month) => (
        <span
          key={month.key}
          className={classNames("absolute top-0", "flex flex-col gap-1.5")}
          style={{ left: `${month.left}%` }}
        >
          <span className={classNames("h-3 text-black")}>{month.year}</span>
          <span>{month.label}</span>
        </span>
      ))}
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
    </div>
  );
}

function WorkRow({
  project,
  heading: Heading,
  axis,
  day,
  locale,
  dict,
}: {
  project: WorkProject;
  heading: "h3" | "h4";
  axis: Axis;
  day: string;
  locale: Locale;
  dict: Dictionary["work"];
}) {
  const { group, start, end, startFrom, percent, partner } = project;
  const isActive = group === "active";
  const hasPeriod = Boolean(start && end);
  const left = position(axis, start || startFrom || day);
  const width = hasPeriod ? position(axis, end) - left : 100 - left;

  // 날짜 하나가 두 줄로 끊기지 않게 빈칸을 줄바꿈 없는 빈칸으로
  const formatDay = (value: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" })
      .format(new Date(value))
      .replace(/ /g, "\u00a0");
  // 정식 제목에 회사 이름이 이미 있으면 협력기관은 적지 않음
  const details = [
    project.fullName,
    project.fullName?.includes(partner) ? "" : partner,
    // 예정(planning)은 구분을 제목으로 따로 묶어 보여 줌
    group === "planning" ? "" : project.category,
    start
      ? `${formatDay(start)} – ${end ? formatDay(end) : dict.undecided}`
      : "",
  ].filter(Boolean);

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
      </div>

      {/* 넓은 화면: 시간축 위의 기간 */}
      <div
        aria-hidden
        className={classNames(
          "relative h-8 max-lg:hidden lg:col-span-7",
          "overflow-hidden rounded-lg bg-black/[0.03]",
        )}
      >
        {hasPeriod ? (
          <span
            className={classNames(
              "absolute inset-y-0 min-w-2",
              "overflow-hidden rounded-lg",
              isActive
                ? "bg-purple/20"
                : group === "done"
                  ? "bg-black/10"
                  : "bg-purple/10",
            )}
            style={{ left: `${left}%`, width: `${width}%` }}
          >
            {isActive && percent !== null ? (
              <WorkBar percent={percent} className="bg-purple" />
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
        <span
          className={classNames(
            "absolute inset-y-0 w-0.5 -translate-x-1/2",
            "bg-black",
          )}
          style={{ left: `${position(axis, day)}%` }}
        />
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
      {isActive && percent !== null ? (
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
        dict={dict}
        className="col-span-2 lg:col-span-7 lg:col-start-3"
      />
    </li>
  );
}
