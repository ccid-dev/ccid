import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * 진행 현황(/work) 잠금. 비밀번호(WORK_PASSWORD)를 맞게 넣으면 서명한 쿠키를 30일 동안 줍니다.
 * - 비밀번호가 비어 있으면 아무도 열 수 없습니다. (설정을 빠뜨렸을 때 공개되지 않게)
 * - 서명 키에 비밀번호와 시트 비밀 문자열을 함께 씁니다. 비밀번호를 바꾸면 전에 준 쿠키는 모두 못 쓰게 되고,
 *   쿠키만 가지고 짧은 비밀번호를 거꾸로 알아낼 수도 없습니다.
 */
const COOKIE = "ccid-work";
const MAX_AGE = 30 * 24 * 60 * 60;

const clean = (value: string | undefined) =>
  (value ?? "").trim().replace(/^["']|["']$/g, "");
const password = () => clean(process.env.WORK_PASSWORD);

const digest = (value: string) => createHash("sha256").update(value).digest();

const sign = (expires: string) =>
  createHmac(
    "sha256",
    `${clean(process.env.SHEETS_BRIDGE_SECRET)}\n${password()}`,
  )
    .update(`ccid work v1 ${expires}`)
    .digest("base64url");

/** 비밀번호와 서명 키가 모두 있어야 잠금을 열 수 있습니다. */
export const isWorkLockReady = () =>
  Boolean(password() && clean(process.env.SHEETS_BRIDGE_SECRET));

/** 길이가 달라도 비교 시간이 같도록 해시끼리 비교합니다. */
export const isWorkPassword = (input: string) =>
  isWorkLockReady() && timingSafeEqual(digest(input), digest(password()));

/** 이 방문자가 비밀번호를 맞게 넣었는지 (쿠키를 읽으므로 페이지는 요청마다 그려집니다) */
export async function hasWorkAccess() {
  const value = (await cookies()).get(COOKIE)?.value ?? "";
  if (!isWorkLockReady()) return false;
  const [expires = "", signature = ""] = value.split(".");
  return (
    Number(expires) > Date.now() &&
    timingSafeEqual(digest(signature), digest(sign(expires)))
  );
}

export async function grantWorkAccess() {
  const expires = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    // 개발 서버(http)에서도 쿠키가 저장되도록 배포에서만 https 전용
    secure: process.env.NODE_ENV === "production", // eslint-disable-line turbo/no-undeclared-env-vars
    maxAge: MAX_AGE,
    path: "/",
  });
}
