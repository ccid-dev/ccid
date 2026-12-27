import "server-only";

import { cookies } from "next/headers";
import { config } from "@/config";

/**
 * 진행 현황(/work) 잠금. 비밀번호 확인과 시트 읽기 · 쓰기는 Supabase Edge Function `work`(supabase/functions/work)가 하고,
 * 여기서는 함수를 부르고 받은 표(token)를 쿠키에 30일 동안 담아 둡니다.
 * - 비밀번호 · 시트 연결은 admin "Work Page" 에서 정합니다. 이 앱에는 비밀 값도, 따로 넣을 환경 변수도 없습니다.
 * - 표가 맞는지는 함수가 매번 확인합니다. 비밀번호를 바꾸면 전에 준 표는 모두 못 쓰게 됩니다.
 */
const COOKIE = "ccid-work";

/** 함수가 골라 준 시트 한 줄 (supabase/functions/work 의 pickRow 와 같게) */
export type WorkRow = Record<
  | "id"
  | "title"
  | "titleEn"
  | "shortName"
  | "status"
  | "startDate"
  | "endDate"
  | "startNote"
  | "deadline"
  | "category"
  | "partner"
  | "projectLead"
  | "members"
  | "updatedAt",
  string
>;

async function callWork<T>(
  body: Record<string, string>,
  // 시트를 새로 읽을 때는 5초쯤 걸립니다 (함수 안의 한도는 25초)
  timeout = 30_000,
): Promise<T> {
  const response = await fetch(`${config.supabase.url}/functions/v1/work`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.supabase.publishableKey,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`work 함수 오류 (${response.status})`);
  return (await response.json()) as T;
}

/** 비밀번호를 확인하고, 맞으면 쿠키를 줍니다. (Server Action 에서만) */
export async function unlockWithPassword(password: string) {
  const result = await callWork<
    | { status: "ok"; token: string; maxAge: number }
    | { status: "wrong" | "busy" | "notReady" | "failed" }
  >({ action: "unlock", password });
  if (result.status !== "ok") return result.status;
  (await cookies()).set(COOKIE, result.token, {
    httpOnly: true,
    sameSite: "lax",
    // 개발 서버(http)에서도 쿠키가 저장되도록 배포에서만 https 전용
    secure: process.env.NODE_ENV === "production", // eslint-disable-line turbo/no-undeclared-env-vars
    maxAge: result.maxAge,
    path: "/",
  });
  return "ok" as const;
}

/** 시트 내용. 쿠키가 없거나 표가 맞지 않으면 "locked" 만 돌아오고 내용은 오지 않습니다. */
export async function readWork() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return { status: "locked" } as const;
  try {
    return await callWork<
      | { status: "ok"; rows: WorkRow[] }
      | { status: "locked" | "notConnected" | "failed" }
    >({ action: "read", token });
  } catch (error) {
    console.error("[work]", error);
    return { status: "failed" } as const;
  }
}

export type WorkEditStatus =
  "ok" | "locked" | "invalid" | "busy" | "notConnected" | "failed";

/** 시트를 고칩니다. 읽고 · 자리를 확인하고 · 쓰느라 10초쯤 걸립니다. (Server Action 에서만) */
export async function editWork(
  body: { action: "addPerson" | "removePerson" | "addProject" } & Record<
    string,
    string
  >,
): Promise<{ status: WorkEditStatus; id?: string }> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return { status: "locked" };
  try {
    return await callWork({ ...body, token }, 58_000);
  } catch (error) {
    console.error("[work]", error);
    return { status: "failed" };
  }
}
