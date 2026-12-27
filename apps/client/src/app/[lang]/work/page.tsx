import classNames from "classnames";
import type { Metadata } from "next";
import { PageHeader } from "@/components/content";
import { WorkLock, WorkNewProject, WorkTimeline } from "@/components/work";
import { hasLocale } from "@/i18n";
import { getDictionary } from "@/i18n/server";
import { getWork } from "@/libs/work";

/** 내부용 — 메뉴 · sitemap 에 넣지 않고, 검색에도 노출하지 않습니다. 비밀번호를 넣어야 열립니다. (libs/work-lock.ts) */
export const metadata: Metadata = {
  title: "Work",
  robots: { index: false, follow: false },
};

/** 시트에 쓰는 데 10초쯤 걸립니다 (읽기 → 자리 확인 → 쓰기). Server Action 도 이 한도를 따릅니다. */
export const maxDuration = 60;

/** 진행 현황: 프로젝트마다 일정과 사람. 사람과 프로젝트는 화면에서 바로 넣고 뺄 수 있고, 내용은 운영 시트에 저장됩니다. */
export default async function WorkPage({ params }: PageProps<"/[lang]/work">) {
  const { lang } = await params;
  if (!hasLocale(lang)) return null;
  const [{ work: t }, work] = await Promise.all([
    getDictionary(lang),
    getWork(lang),
  ]);

  if (work.status === "locked")
    return (
      <div className={classNames("min-h-svh")}>
        <PageHeader title={t.title} description={t.lock.description} />
        <div
          className={classNames(
            "lg:grid lg:grid-cols-10 lg:gap-x-10",
            "px-5 pt-6 pb-24 md:px-10",
          )}
        >
          <div className={classNames("lg:col-span-8 lg:col-start-3")}>
            <WorkLock dict={t.lock} />
          </div>
        </div>
      </div>
    );

  const isOk = work.status === "ok";
  return (
    <>
      <PageHeader title={t.title} description={t.description}>
        {isOk ? (
          <div
            className={classNames(
              "flex flex-wrap items-center justify-between gap-x-6 gap-y-4",
            )}
          >
            <p className={classNames("text-sm text-sub")}>
              {work.updated ? (
                <>
                  {t.updated}{" "}
                  <time dateTime={work.updated}>
                    {new Intl.DateTimeFormat(lang, {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    }).format(new Date(work.updated))}
                  </time>
                </>
              ) : null}
            </p>
            <WorkNewProject categories={work.categories} dict={t.edit} />
          </div>
        ) : null}
      </PageHeader>
      <div
        className={classNames("px-5 pt-16 pb-24 md:px-10 md:pt-24 md:pb-40")}
      >
        {isOk && work.projects.length > 0 ? (
          <WorkTimeline
            projects={work.projects}
            candidates={work.candidates}
            day={work.day}
            locale={lang}
            dict={t}
          />
        ) : (
          <p className={classNames("text-base text-sub")}>
            {isOk ? t.empty : t[work.status]}
          </p>
        )}
      </div>
    </>
  );
}
