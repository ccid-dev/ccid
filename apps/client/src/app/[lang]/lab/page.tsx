import classNames from "classnames";
import type { Metadata } from "next";
import { ROUTES } from "@/constants";
import { hasLocale } from "@/i18n";
import { getDictionary } from "@/i18n/server";
import { pageMetadata } from "@/libs/seo";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/lab">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return pageMetadata(lang, dict, {
    path: ROUTES.lab,
    title: dict.lab.title,
    description: dict.lab.description,
  });
}

/**
 * Lab — 곧 공개 대문.
 * 홈 첫 화면과 같은 틀: 큰 "Lab" (홈 "cciD" 와 같은 크기), 바로 오른쪽에 소개.
 * 바탕은 푸터와 같은 진보라(#24202e) 한 색, 글자는 흰색(설명은 흰색 60%) — 헤더도 흰 글자가 되도록 data-header-tone="dark" (HeaderTone)
 * 움직이는 그라디언트는 우선 뺌. 다시 넣을 때: <HeroBackground config={labBackground} /> (보라 톤 값은 lab-background.json 에 남겨 둠)
 */
export default async function LabPage({ params }: PageProps<"/[lang]/lab">) {
  const { lang } = await params;
  if (!hasLocale(lang)) return null;
  const dict = await getDictionary(lang);

  return (
    <div
      data-header-tone="dark"
      className={classNames(
        "relative isolate min-h-[100svh]",
        "flex flex-col justify-center",
        "px-5 md:px-10",
        "pt-24 pb-14 md:pb-20",
        "bg-[#24202e]",
        "text-white",
      )}
    >
      <div
        className={classNames(
          // 좁은 화면: 설명 → 글자 / 넓은 화면: 큰 "Lab" 바로 오른쪽 글자 윗선에 설명
          "flex flex-col gap-8",
          "md:flex-row items-center justify-center md:gap-12",
        )}
      >
        <h1
          className={classNames(
            "font-neuehaas text-[20vw] leading-none  md:text-[7vw]",
          )}
        >
          {dict.lab.title}
        </h1>

        <div
          className={classNames(
            // 예전 Coming soon 한 줄(20px) + 간격(12px) 자리를 비워 두어 첫 문장 높이를 그대로 유지
            "max-w-md ",
            "flex flex-col gap-3 ",
          )}
        >
          <p
            className={classNames("font-medium break-keep text-lg 2xl:text-xl")}
          >
            {dict.lab.lead}
          </p>
          <p
            className={classNames(
              "text-sm md:text-base 2xl:text-lg",
              "leading-snug break-keep text-white/60",
            )}
          >
            {dict.lab.description}
          </p>
        </div>
      </div>
    </div>
  );
}
