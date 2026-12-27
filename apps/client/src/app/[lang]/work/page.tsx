import classNames from "classnames";
import type { Metadata } from "next";
import { PageHeader } from "@/components/content";
import { WorkLock, WorkTimeline } from "@/components/work";
import { hasLocale } from "@/i18n";
import { getDictionary } from "@/i18n/server";
import { getWork } from "@/libs/work";

/** 내부용 — 메뉴 · sitemap 에 넣지 않고, 검색에도 노출하지 않습니다. 비밀번호를 넣어야 열립니다. (libs/work-lock.ts) */
export const metadata: Metadata = {
  title: "Work",
  robots: { index: false, follow: false },
};

/** 진행 현황: 예전 사이트 /lab(Lab Ops)의 타임라인만 읽기 전용으로 옮긴 페이지 */
export default async function WorkPage({ params }: PageProps<"/[lang]/work">) {
  const { lang } = await params;
  if (!hasLocale(lang)) return null;
  const [{ work: t }, work] = await Promise.all([
    getDictionary(lang),
    getWork(lang),
  ]);

  if (work.status === "locked" || work.status === "notReady")
    return (
      <div className={classNames("min-h-svh")}>
        <PageHeader
          title={t.title}
          description={
            work.status === "locked" ? t.lock.description : t.lock.notReady
          }
        />
        {work.status === "locked" ? (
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
        ) : null}
      </div>
    );

  const isOk = work.status === "ok";
  return (
    <>
      <PageHeader title={t.title} description={t.description}>
        {isOk && work.updated ? (
          <p className={classNames("text-sm text-sub")}>
            {t.updated}{" "}
            <time dateTime={work.updated}>
              {new Intl.DateTimeFormat(lang, {
                dateStyle: "medium",
                timeZone: "UTC",
              }).format(new Date(work.updated))}
            </time>
          </p>
        ) : null}
      </PageHeader>
      <div
        className={classNames("px-5 pt-16 pb-24 md:px-10 md:pt-24 md:pb-40")}
      >
        {isOk && work.projects.length > 0 ? (
          <WorkTimeline
            projects={work.projects}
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
