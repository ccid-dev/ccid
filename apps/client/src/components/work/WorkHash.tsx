"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 홈 주소 뒤에 #work 를 붙이면(/#work) 진행 현황으로 보냅니다. 메뉴에는 없는 링크 전용 입구입니다. */
export function WorkHash({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#work") router.replace(href);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [href, router]);
  return null;
}
