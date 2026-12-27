"use server";

import { headers } from "next/headers";
import { allowOnce, clientIp, MINUTE } from "@/libs/talk/guard";
import { unlockWithPassword } from "@/libs/work-lock";

export type UnlockState = {
  error?: "wrong" | "busy" | "notReady" | "failed";
  tries: number;
};

/**
 * 비밀번호 확인. 맞으면 쿠키를 주고, 페이지가 같은 응답에서 바로 열린 화면으로 다시 그려집니다.
 * 짧은 비밀번호를 하나씩 넣어 보지 못하게 두 겹으로 셉니다: 같은 IP 10분 30번(여기, 서버 메모리.
 * 연구실은 여럿이 IP 를 같이 써서 넉넉하게) · 전체 하루 300번(Edge Function 이 DB 에 셉니다).
 */
export async function unlockWork(
  previous: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const tries = previous.tries + 1;
  const ip = clientIp({ headers: await headers() });
  if (!allowOnce("work:ip", ip, { limit: 30, windowMs: 10 * MINUTE }))
    return { error: "busy", tries };
  try {
    const status = await unlockWithPassword(
      String(formData.get("password") ?? "").trim(),
    );
    return status === "ok" ? { tries } : { error: status, tries };
  } catch (error) {
    console.error("[work]", error);
    return { error: "failed", tries };
  }
}
