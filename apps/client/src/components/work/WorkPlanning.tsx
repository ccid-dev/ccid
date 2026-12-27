import classNames from "classnames";
import type { ReactNode } from "react";
import type { Dictionary } from "@/i18n";
import type { WorkPerson, WorkProject } from "@/libs/work";

/**
 * 날짜가 아직 없는 프로젝트: 왼쪽 2칸 = 구분, 오른쪽 8칸 = 프로젝트마다 한 면 (이름 · 협력기관 / 리드 / 참여 / 시작).
 * 누가 어디에 들어가는지 한눈에 비교하는 목록이라 펼치지 않고 모두 보여 줍니다.
 */
export function WorkPlanning({
  projects,
  dict,
}: {
  projects: WorkProject[];
  dict: Dictionary["work"];
}) {
  // 구분은 시트에 나온 순서대로, 구분이 없는 것은 맨 뒤
  const categories = [...new Set(projects.map((project) => project.category))]
    .filter(Boolean)
    .concat("");

  return (
    <section aria-labelledby="work-planning">
      <h2
        id="work-planning"
        className={classNames(
          "pb-6 lg:pb-8",
          "font-neuehaas text-2xl leading-tight",
        )}
      >
        {dict.groups.planning}{" "}
        <span className={classNames("text-sub")}>{projects.length}</span>
      </h2>
      <div className={classNames("flex flex-col gap-10")}>
        {categories.map((category) => {
          const items = projects.filter(
            (project) => project.category === category,
          );
          if (items.length === 0) return null;
          return (
            <div
              key={category || "other"}
              className={classNames("grid gap-y-3 lg:grid-cols-10 lg:gap-x-10")}
            >
              <h3
                className={classNames(
                  "lg:col-span-2 lg:pt-4",
                  "text-base leading-snug font-medium",
                )}
              >
                {category || dict.otherCategory}
              </h3>
              <ul
                className={classNames("lg:col-span-8", "flex flex-col gap-2")}
              >
                {items.map((project) => (
                  <li
                    key={project.id}
                    className={classNames(
                      "grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-8",
                      "px-5 py-4",
                      "rounded-2xl bg-black/[0.03]",
                    )}
                  >
                    <div className={classNames("min-w-0 lg:col-span-2")}>
                      <h4
                        className={classNames(
                          "text-base leading-snug font-medium break-words",
                        )}
                      >
                        {project.name}
                      </h4>
                      {project.partner ? (
                        <p
                          className={classNames(
                            "mt-0.5",
                            "text-sm text-black/65",
                          )}
                        >
                          {project.partner}
                        </p>
                      ) : null}
                    </div>
                    <Field label={dict.lead} className="lg:col-span-2">
                      <Names people={project.leads} empty={dict.undecided} />
                    </Field>
                    <Field label={dict.members} className="lg:col-span-3">
                      <Names people={project.members} empty={dict.undecided} />
                    </Field>
                    <Field label={dict.start}>
                      {project.startNote || dict.undecided}
                    </Field>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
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
    <div className={classNames("min-w-0", className)}>
      <p className={classNames("text-sm text-black/65")}>{label}</p>
      <div className={classNames("mt-0.5", "text-sm leading-relaxed")}>
        {children}
      </div>
    </div>
  );
}

/** 이름을 쉼표로 잇고, 비고(학년 · 소속 · 역할)는 이름 뒤에 흐리게 */
function Names({ people, empty }: { people: WorkPerson[]; empty: string }) {
  if (people.length === 0) return empty;
  return people.map((person, index) => (
    <span key={`${person.name}-${index}`}>
      {index > 0 ? ", " : null}
      {person.name}
      {person.role ? (
        <span className={classNames("text-black/65")}> ({person.role})</span>
      ) : null}
    </span>
  ));
}
