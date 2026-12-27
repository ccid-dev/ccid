import { CroppedImage } from "@repo/blocks";
import classNames from "classnames";
import type { Dictionary } from "@/i18n";
import type { WorkPerson, WorkProject } from "@/libs/work";

/** 프로젝트의 PM · TF 를 사진과 이름으로. 넓은 화면은 시간축 7칸 중 PM 2칸 · TF 5칸이라 줄마다 세로로 맞습니다. */
export function WorkPeople({
  project,
  dict,
  className,
}: {
  project: WorkProject;
  dict: Dictionary["work"];
  className?: string;
}) {
  return (
    <dl
      className={classNames("grid gap-x-10 gap-y-3 lg:grid-cols-7", className)}
    >
      <Group
        label={dict.pm}
        people={project.pm}
        dict={dict}
        span="lg:col-span-2"
      />
      <Group
        label={dict.tf}
        people={project.tf}
        dict={dict}
        span="lg:col-span-5"
      />
    </dl>
  );
}

function Group({
  label,
  people,
  dict,
  span,
}: {
  label: string;
  people: WorkPerson[];
  dict: Dictionary["work"];
  span: string;
}) {
  return (
    <div className={classNames("min-w-0", span, "flex gap-3")}>
      <dt
        className={classNames(
          "w-6 shrink-0",
          "text-sm leading-8 text-black/65",
        )}
      >
        {label}
      </dt>
      <dd className={classNames("min-w-0")}>
        {people.length > 0 ? (
          <ul className={classNames("flex flex-wrap gap-x-5 gap-y-2")}>
            {people.map((person, index) => (
              <Person
                key={`${person.name}-${index}`}
                person={person}
                note={person.role || (person.isLead ? dict.lead : "")}
              />
            ))}
          </ul>
        ) : (
          <span className={classNames("text-sm leading-8 text-black/65")}>
            {dict.undecided}
          </span>
        )}
      </dd>
    </div>
  );
}

function Person({ person, note }: { person: WorkPerson; note: string }) {
  return (
    <li className={classNames("min-w-0", "flex items-center gap-2")}>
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
      <span className={classNames("min-w-0", "leading-tight break-keep")}>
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
    </li>
  );
}
