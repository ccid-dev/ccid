import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * 진행 현황(/work) 잠금과 시트 읽기. client 서버(libs/work-lock.ts)가 부릅니다.
 *   { action: "unlock", password } → { status: "ok", token, maxAge } | "wrong" | "busy" | "notReady"
 *   { action: "read", token }      → { status: "ok", rows } | "locked" | "notConnected" | "failed"
 *
 * 비밀번호 · 시트 비밀 문자열은 work_settings 표(admin "Work Page" 에서 입력)에 있고 여기서만 읽습니다.
 * 그래서 Vercel 에는 이 페이지용 환경 변수가 없습니다. 주소를 아는 누구나 부를 수 있으므로 늘 비밀번호나 표를 확인합니다.
 */

const MAX_AGE = 30 * 24 * 60 * 60;
/** 시트에서 고친 내용이 반영되기까지 걸리는 시간 */
const FRESH_MS = 5 * 60_000;

type Settings = {
  password_hash: string;
  bridge_url: string;
  bridge_secret: string;
  snapshot: unknown[] | null;
  snapshot_at: string | null;
};

const env = (name: string) => Deno.env.get(name) ?? "";
const serviceKey: string =
  JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default ??
  env("SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(env("SUPABASE_URL"), serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const encoder = new TextEncoder();
const text = (value: unknown) => String(value ?? "").trim();
const reply = (body: Record<string, unknown>) =>
  Response.json(body, { headers: { "Cache-Control": "no-store" } });

const toBase64 = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = (value: string) =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

/** 어디서 틀렸는지 걸린 시간으로 알 수 없게 끝까지 비교 */
function same(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++)
    diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** 저장 모양: pbkdf2$반복 횟수$salt$hash (admin app/work/actions.ts 와 같게) */
async function isPassword(input: string, stored: string) {
  const [kind, iterations, salt, hash] = stored.split("$");
  if (kind !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: fromBase64(salt),
      iterations: Number(iterations),
    },
    key,
    256,
  );
  return same(toBase64(bits), hash);
}

/** 표 서명. 비밀번호가 키에 들어가므로 비밀번호를 바꾸면 전에 준 표는 모두 못 쓰게 됩니다. */
async function sign(expires: string, settings: Settings) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`${serviceKey}\n${settings.password_hash}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toBase64(
    await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(`ccid work v1 ${expires}`),
    ),
  );
}

async function isToken(token: string, settings: Settings) {
  const [expires = "", signature = ""] = token.split(".");
  return (
    Number(expires) > Date.now() &&
    same(signature, await sign(expires, settings))
  );
}

/** 시트 한 줄에서 화면에 쓰는 칸만. 메모 · 연락 기록 · 이메일 · 링크는 DB 에도 남기지 않습니다. */
const pickRow = (row: Record<string, unknown>) => ({
  id: text(row.id),
  title: text(row.title),
  titleEn: text(row.titleEn),
  shortName: text(row.shortName),
  status: text(row.status),
  startDate: text(row.startDate),
  endDate: text(row.endDate),
  // 날짜로 적기 어려운 시작 시기는 설명 칸의 "시작 시기: …" 줄만 가져옵니다
  startNote:
    /^\s*시작 시기\s*:\s*(.+)$/m.exec(text(row.description))?.[1]?.trim() ?? "",
  category: text(row.category),
  partner: text(row.clientOrPartner),
  projectLead: text(row.projectLead),
  members: text(row.members),
  updatedAt: text(row.updatedAt),
});

async function readSheet(settings: Settings) {
  const response = await fetch(settings.bridge_url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({
      secret: settings.bridge_secret,
      action: "opsGetAll",
    }),
    // Apps Script 는 보통 5초쯤 걸리고 가끔 멈춥니다.
    signal: AbortSignal.timeout(25_000),
  });
  // 오류일 때 200 으로 HTML 이 오기도 해서 JSON 인지까지 확인
  const data = await response.json().catch(() => null);
  if (!data?.ok || !Array.isArray(data.projects))
    throw new Error(`운영 시트를 읽지 못했습니다 (${response.status})`);
  return (data.projects as Record<string, unknown>[])
    .filter(
      (row) =>
        text(row.id) && !text(row.deletedAt) && text(row.status) !== "archived",
    )
    .map(pickRow);
}

async function read(settings: Settings) {
  const age = settings.snapshot_at
    ? Date.now() - Date.parse(settings.snapshot_at)
    : Infinity;
  if (settings.snapshot && age < FRESH_MS)
    return reply({ status: "ok", rows: settings.snapshot });
  if (!settings.bridge_url || !settings.bridge_secret)
    return reply({ status: "notConnected" });
  try {
    const rows = await readSheet(settings);
    await db
      .from("work_settings")
      .update({ snapshot: rows, snapshot_at: new Date().toISOString() })
      .eq("id", 1);
    return reply({ status: "ok", rows });
  } catch (error) {
    console.error("[work]", error);
    // 시트가 잠깐 안 되면 마지막으로 읽은 내용을 보여 줍니다. (연결을 바꾼 직후에는 snapshot_at 이 비어 있음)
    return settings.snapshot && settings.snapshot_at
      ? reply({ status: "ok", rows: settings.snapshot })
      : reply({ status: "failed" });
  }
}

async function unlock(password: string, settings: Settings) {
  if (!settings.password_hash) return reply({ status: "notReady" });
  const { data: allowed, error } = await db.rpc("work_count_try");
  if (error) throw error;
  if (!allowed) return reply({ status: "busy" });
  if (!(await isPassword(password, settings.password_hash)))
    return reply({ status: "wrong" });
  const expires = String(Date.now() + MAX_AGE * 1000);
  return reply({
    status: "ok",
    token: `${expires}.${await sign(expires, settings)}`,
    maxAge: MAX_AGE,
  });
}

Deno.serve(async (request) => {
  if (request.method !== "POST")
    return new Response("Method Not Allowed", { status: 405 });
  try {
    const body = await request.json().catch(() => null);
    const { data, error } = await db
      .from("work_settings")
      .select("password_hash, bridge_url, bridge_secret, snapshot, snapshot_at")
      .eq("id", 1)
      .single();
    if (error) throw error;
    const settings = data as Settings;

    if (body?.action === "unlock")
      return await unlock(text(body.password).slice(0, 100), settings);
    if (body?.action === "read")
      return settings.password_hash &&
        (await isToken(text(body.token).slice(0, 200), settings))
        ? await read(settings)
        : reply({ status: "locked" });
    return new Response("Bad Request", { status: 400 });
  } catch (error) {
    console.error("[work]", error);
    return reply({ status: "failed" });
  }
});
