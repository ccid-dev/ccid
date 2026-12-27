"use server";

import { pbkdf2, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { ROUTES } from "@/constants";
import { requireMaster } from "@/libs/auth";
import { createClient } from "@/libs/supabase/server";
import { formText } from "@/utils";

const MIN_PASSWORD_LENGTH = 4;
const ITERATIONS = 210_000;

/** 저장 모양: pbkdf2$반복 횟수$salt$hash (Edge Function supabase/functions/work 가 같은 방식으로 확인) */
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await promisify(pbkdf2)(
    password,
    salt,
    ITERATIONS,
    32,
    "sha256",
  );
  return `pbkdf2$${ITERATIONS}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

/** Apps Script 웹앱 주소인지 (시트 주소를 잘못 넣는 일이 잦아 따로 확인) */
const isBridgeUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "script.google.com";
  } catch {
    return false;
  }
};

/** /work 설정 저장 (메인테이너). 빈칸은 바꾸지 않습니다. 비밀 값은 저장한 뒤 다시 읽을 수 없습니다. */
export async function saveWorkSettings(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireMaster();
  const password = formText(formData, "password");
  const bridgeUrl = formText(formData, "bridge_url");
  const bridgeSecret = formText(formData, "bridge_secret");
  if (!password && !bridgeUrl && !bridgeSecret)
    return { error: "바꿀 값을 입력해 주세요." };
  if (password && password.length < MIN_PASSWORD_LENGTH)
    return {
      error: `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`,
    };
  if (bridgeUrl && !isBridgeUrl(bridgeUrl))
    return {
      error:
        "Apps Script 주소는 https://script.google.com/ 으로 시작해야 합니다. 시트 주소가 아닙니다.",
    };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_settings")
    .update({
      ...(password ? { password_hash: await hashPassword(password) } : {}),
      ...(bridgeUrl ? { bridge_url: bridgeUrl } : {}),
      ...(bridgeSecret ? { bridge_secret: bridgeSecret } : {}),
      // 연결을 바꾸면 저장해 둔 내용을 쓰지 않고 시트부터 다시 읽습니다
      ...(bridgeUrl || bridgeSecret ? { snapshot_at: null } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id");
  if (error) return { error: `저장하지 못했습니다. (${error.message})` };
  if (!data.length) return { error: "저장할 권한이 없습니다." };

  revalidatePath(ROUTES.work);
  return {
    message: password
      ? "저장했습니다. 이미 열어 둔 사람도 새 비밀번호를 넣어야 합니다."
      : "저장했습니다. 사이트의 /work 에서 확인해 주세요.",
  };
}
