import classNames from "classnames";
import type { Dictionary } from "@/i18n";
import type { WorkProject } from "@/libs/work";

/**
 * 아직 프로젝트가 아니라 연락을 주고받는 곳: 왼쪽 2칸 = 회사 · 조직, 오른쪽 8칸 = 부서 · 담당자마다 한 면.
 * 같은 조직의 여러 부서는 한 이름 아래에 모읍니다. 틀은 WorkPlanning 과 같게 맞춥니다.
 */
export function WorkContacts({
  projects,
  dict,
}: {
  projects: WorkProject[];
  dict: Dictionary["work"];
}) {
  // 조직은 시트에 나온 순서대로
  const names = [...new Set(projects.map((project) => project.name))];

  return (
    <section aria-labelledby="work-contact">
      <h2
        id="work-contact"
        className={classNames(
          "pb-6 lg:pb-8",
          "font-neuehaas text-2xl leading-tight",
        )}
      >
        {dict.groups.contact}{" "}
        <span className={classNames("text-sub")}>{projects.length}</span>
      </h2>
      <div className={classNames("flex flex-col gap-8 lg:gap-2")}>
        {names.map((name) => (
          <div
            key={name}
            className={classNames("grid gap-y-3 lg:grid-cols-10 lg:gap-x-10")}
          >
            <h3
              className={classNames(
                "min-w-0 lg:col-span-2 lg:pt-4",
                "text-base leading-snug font-medium break-words",
              )}
            >
              {name}
            </h3>
            <ul className={classNames("lg:col-span-8", "flex flex-col gap-2")}>
              {projects
                .filter((project) => project.name === name)
                .map((project) => (
                  <li
                    key={project.id}
                    className={classNames(
                      "px-5 py-4",
                      "rounded-2xl bg-black/[0.03]",
                      "text-base leading-snug break-words",
                    )}
                  >
                    {project.partner || dict.undecided}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
