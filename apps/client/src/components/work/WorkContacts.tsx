import classNames from "classnames";
import type { Dictionary } from "@/i18n";
import type { WorkProject } from "@/libs/work";

/**
 * 아직 프로젝트가 아니라 연락을 주고받는 곳: 왼쪽 2칸 = 구역 이름, 오른쪽 8칸 = 곳마다 한 면 (회사 · 조직 / 부서 · 팀).
 * 부서 없이 회사만 있는 곳도 있습니다.
 */
export function WorkContacts({
  projects,
  dict,
}: {
  projects: WorkProject[];
  dict: Dictionary["work"];
}) {
  return (
    <section
      aria-labelledby="work-contact"
      className={classNames("grid gap-y-6 lg:grid-cols-10 lg:gap-x-10")}
    >
      <h2
        id="work-contact"
        className={classNames(
          "lg:col-span-2 lg:pt-3",
          "font-neuehaas text-2xl leading-tight",
        )}
      >
        {dict.groups.contact}{" "}
        <span className={classNames("text-sub")}>{projects.length}</span>
      </h2>
      <ul className={classNames("lg:col-span-8", "flex flex-col gap-2")}>
        {projects.map((project) => (
          <li
            key={project.id}
            id={`work-${project.id}`}
            className={classNames(
              "grid gap-x-10 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-8",
              "px-5 py-4",
              "rounded-2xl bg-black/[0.03]",
              "text-base leading-snug break-words",
            )}
          >
            <p className={classNames("min-w-0 lg:col-span-2", "font-medium")}>
              {project.name}
            </p>
            {project.partner ? (
              <p className={classNames("min-w-0 lg:col-span-6")}>
                {project.partner}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
