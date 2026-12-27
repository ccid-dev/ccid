"use server";

import { headers } from "next/headers";
import { allowOnce, clientIp, MINUTE } from "@/libs/talk/guard";
import { grantWorkAccess, isWorkPassword } from "@/libs/work-lock";

export type UnlockState = { error?: "wrong" | "busy"; tries: number };

/**
 * 비밀번호 확인. 맞으면 쿠키를 주고, 페이지가 같은 응답에서 바로 열린 화면으로 다시 그려집니다.
 * 짧은 비밀번호를 하나씩 넣어 보지 못하게 같은 IP 10분 30번(연구실은 여럿이 IP 를 같이 써서 넉넉하게) ·
 * 사이트 전체 하루 300번까지만 받습니다. (서버 메모리에 세는 느슨한 한도 — guard.ts 참고)
 */
export async function unlockWork(
  previous: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const tries = previous.tries + 1;
  const ip = clientIp({ headers: await headers() });
  if (
    !allowOnce("work:ip", ip, { limit: 30, windowMs: 10 * MINUTE }) ||
    !allowOnce("work", "site", { limit: 300, windowMs: 24 * 60 * MINUTE })
  )
    return { error: "busy", tries };
  if (!isWorkPassword(String(formData.get("password") ?? "").trim()))
    return { error: "wrong", tries };
  await grantWorkAccess();
  return { tries };
}
