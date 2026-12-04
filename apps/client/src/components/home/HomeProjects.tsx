import classNames from "classnames";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Reveal } from "@/components/content";
import { ROUTES } from "@/constants";
import { localePath, localized, type Locale } from "@/i18n";
import type { ProjectWithThemes } from "@/libs/content";

/** 프로젝트를 여는 링크 (Projects 페이지 + 모달) */
export const projectHref = (locale: Locale, project: ProjectWithThemes) =>
  `${localePath(locale, ROUTES.projects)}#${project.slug || project.id}`;

/**
 * 홈 Projects: 큰 글자 목록. 누르면 Projects 페이지로 가서 그 프로젝트 모달이 열립니다.
 * 넓은 화면에서는 내용 8칸에 맞춥니다: 연도 1 · 제목(+ 아래 회사명) 6 · 화살표 1.
 * 모션: 화면에 들어올 때 위에서부터 차례로 떠오르고, 한 줄에 마우스를 올리면 그 줄에 푸터색(#24202e)을 밝게 한 단색이 깔리고 나머지 줄이 흐려집니다.
 * 구역 바탕이 오프화이트로 바뀌면(HomeProjectsTint 의 data-tint="on") 줄마다 반투명 흰 카드(50%)가 위에서부터 0.3초 간격으로 차례로 깔리고,
 *   마우스를 올린 줄은 흰색 100% 가 됩니다.
 *   (바탕이 어느 정도 물든 0.6초 뒤 첫 줄 시작 · 바탕이 빠질 땐 간격 없이 0.3초 만에 함께 사라짐)
 */
export function HomeProjects({
  projects,
  locale,
}: {
  projects: ProjectWithThemes[];
  locale: Locale;
}) {
  return (
    // gap-2: 흰 카드가 깔렸을 때 줄마다 떨어져 보이게
    <ul className={classNames("group/list -mx-4 flex flex-col gap-2 md:-mx-5")}>
      {projects.map((project, index) => {
        return (
          <li key={project.id}>
            <Reveal delay={index * 60}>
              <Link
                href={projectHref(locale, project)}
                cursor-label="View"
                className={classNames(
                  "group grid gap-x-8 gap-y-1 md:grid-cols-[56px_minmax(0,1fr)_64px] md:items-baseline",
                  "lg:grid-cols-8 lg:gap-x-10",
                  "px-4 py-4 md:px-5",
                  // isolate: 호버 그라데이션(-z-10)이 글 아래에 깔리게
                  "relative isolate overflow-hidden rounded-2xl",
                  // 다른 줄 흐리게 (보고 있는 줄은 그대로)
                  "group-hover/list:opacity-40 hover:opacity-100! focus-visible:opacity-100!",
                )}
              >
                {/*
                  반투명 흰 카드(50%): 바탕이 오프화이트일 때만. 줄 번호(--i)만큼 늦게 나타나 위에서부터 차례로 (0.6초 + 0.3초 × 번호)
                  — 순서 값만 inline style, 시간 계산은 클래스에
                */}
                <span
                  aria-hidden
                  style={{ "--i": index } as CSSProperties}
                  className={classNames(
                    "pointer-events-none absolute inset-0 -z-10 rounded-[inherit]",
                    "bg-white",
                    "opacity-0 transition-opacity duration-300 ease-out motion-reduce:transition-none",
                    "group-data-[tint=on]/tint:opacity-50 group-data-[tint=on]/tint:duration-700 group-data-[tint=on]/tint:[transition-delay:calc(0.6s_+_var(--i)*0.3s)]",
                  )}
                />
                {/*
                  호버: 바탕이 오프화이트면 흰색 100% (반투명 카드가 꽉 찬 흰색으로).
                  바탕이 흰색일 땐 흰색이 안 보이므로 푸터색(#24202e)을 흰색에 10% 섞은 밝은 단색
                */}
                <span
                  aria-hidden
                  className={classNames(
                    "pointer-events-none absolute inset-0 -z-10 rounded-[inherit]",
                    "bg-[color-mix(in_srgb,#24202e_10%,white)] group-data-[tint=on]/tint:bg-white",
                    "opacity-0 transition-opacity duration-500 group-hover:opacity-100",
                  )}
                />
                <span
                  className={classNames(
                    "font-neuehaas text-sm font-medium text-sub",
                  )}
                >
                  {project.year_start}
                </span>
                {/* 제목 + 바로 아래 회사명 (한 덩어리로 읽히도록) */}
                <span
                  className={classNames("flex flex-col gap-1 lg:col-span-6")}
                >
                  <span
                    className={classNames(
                      "text-lg leading-snug break-keep md:text-xl",
                    )}
                  >
                    {localized(project, "title", locale)}
                  </span>
                  <span className={classNames("truncate text-sm text-sub")}>
                    {localized(project, "client", locale)}
                  </span>
                </span>
                {/* 좁은 화면은 줄 전체가 눌리는 걸로 충분해 화살표를 숨김 */}
                <span
                  aria-hidden
                  className={classNames(
                    "hidden md:block",
                    "transition group-hover:translate-x-1",
                    "text-right font-neuehaas text-sub group-hover:text-main",
                  )}
                >
                  →
                </span>
              </Link>
            </Reveal>
          </li>
        );
      })}
    </ul>
  );
}
