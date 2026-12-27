import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * 진행 현황(/work) 잠금과 시트 읽기 · 쓰기. client 서버(libs/work-lock.ts)가 부릅니다.
 *   { action: "unlock", password } → { status: "ok", token, maxAge } | "wrong" | "busy" | "notReady"
 *   { action: "read", token }      → { status: "ok", rows } | "locked" | "notConnected" | "failed"
 *   { action: "addPerson", token, project, cell, person, role, at }  → { status: "ok" } | "locked" | "invalid" | …
 *   { action: "removePerson", token, project, person }               → 〃
 *   { action: "addProject", token, title, category, partner, startDate, endDate, deadline } → { status: "ok", id } | 〃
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

type SheetRow = Record<string, unknown>;

/** 설명 칸에서 "시작 시기: …" · "데드라인: …" 줄만 */
const noteLine = (row: SheetRow, name: string) =>
  new RegExp(`^\\s*${name}\\s*:\\s*(.+)$`, "m")
    .exec(text(row.description))?.[1]
    ?.trim() ?? "";

/** 시트 한 줄에서 화면에 쓰는 칸만. 메모 · 연락 기록 · 이메일 · 링크는 DB 에도 남기지 않습니다. */
const pickRow = (row: SheetRow) => ({
  id: text(row.id),
  title: text(row.title),
  titleEn: text(row.titleEn),
  shortName: text(row.shortName),
  status: text(row.status),
  startDate: text(row.startDate),
  endDate: text(row.endDate),
  startNote: noteLine(row, "시작 시기"),
  deadline: noteLine(row, "데드라인"),
  category: text(row.category),
  partner: text(row.clientOrPartner),
  projectLead: text(row.projectLead),
  members: text(row.members),
  updatedAt: text(row.updatedAt),
});

/** 시트에 붙은 Apps Script 웹앱을 부릅니다. */
async function callBridge(
  settings: Settings,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const response = await fetch(settings.bridge_url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ secret: settings.bridge_secret, ...payload }),
    // Apps Script 는 보통 5초쯤 걸리고 가끔 멈춥니다.
    signal: AbortSignal.timeout(25_000),
  });
  // 오류일 때 200 으로 HTML 이 오기도 해서 JSON 인지까지 확인
  const data = await response.json().catch(() => null);
  if (!data?.ok)
    throw new Error(`운영 시트 연결이 응답하지 않습니다 (${response.status})`);
  return data;
}

/** ops_projects 탭의 모든 줄 (id 가 빈 줄은 빠져서 옵니다) */
async function fetchRows(settings: Settings) {
  const { projects } = await callBridge(settings, { action: "opsGetAll" });
  if (!Array.isArray(projects)) throw new Error("ops_projects 탭이 없습니다");
  return projects as SheetRow[];
}

const visibleRows = (rows: SheetRow[]) =>
  rows
    .filter(
      (row) =>
        text(row.id) && !text(row.deletedAt) && text(row.status) !== "archived",
    )
    .map(pickRow);

/** 화면에 보일 내용을 DB 에 남깁니다. rows 가 없으면 다음에 볼 때 시트를 다시 읽게만 합니다. */
async function saveSnapshot(rows?: SheetRow[]) {
  const { error } = await db
    .from("work_settings")
    .update(
      rows
        ? {
            snapshot: visibleRows(rows),
            snapshot_at: new Date().toISOString(),
          }
        : { snapshot_at: new Date(0).toISOString() },
    )
    .eq("id", 1);
  if (error) throw error;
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
    const rows = await fetchRows(settings);
    await saveSnapshot(rows);
    return reply({ status: "ok", rows: visibleRows(rows) });
  } catch (error) {
    console.error("[work]", error);
    // 시트가 잠깐 안 되면 마지막으로 읽은 내용을 보여 줍니다. (연결을 바꾼 직후에는 snapshot_at 이 비어 있음)
    return settings.snapshot && settings.snapshot_at
      ? reply({ status: "ok", rows: settings.snapshot })
      : reply({ status: "failed" });
  }
}

/* ── 시트 고치기 ──────────────────────────────────────────
 * Apps Script 의 줄 단위 저장(opsApply)은 쓰지 않습니다. 저장할 때마다 People 탭과 프로젝트별 탭을 지우고
 * 다시 그려서, 예전 사이트가 함께 보내던 구성원 명단이 없으면 내용이 사라집니다. 칸 단위 읽기 · 쓰기만 씁니다.
 */

const SHEET = "ops_projects";
/** 국문 이름표가 적힌 줄 (프로젝트가 아님) */
const NAMES_ROW = "work_names";

/** 칸에 넣을 글자: 줄바꿈을 없애고, 수식(= + - @)으로 읽히지 않게 앞 기호를 뺌 */
const clean = (value: unknown, max: number) =>
  text(value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/^[\s=+\-@']+/, "")
    .slice(0, max)
    .trim();
/** 사람 칸의 구분 기호( ; : , )가 이름에 섞이지 않게 */
const cleanName = (value: unknown, max = 60) =>
  clean(text(value).replace(/[;:,]+/g, " "), max);
/** 글자가 하나도 없으면(숫자 · 기호만) 시트가 날짜나 숫자로 바꿔 버립니다 */
const hasLetter = (value: string) => /\p{L}/u.test(value);
const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** 0 → A, 25 → Z, 26 → AA */
const columnName = (index: number): string =>
  (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") +
  String.fromCharCode(65 + (index % 26));

const readCell = async (settings: Settings, a1: string) =>
  text(
    (await callBridge(settings, { action: "read", sheet: SHEET, a1 })).value,
  );

/** 여러 칸을 한 번에 쓰고, 쓰기 직전에 들어 있던 글자를 돌려줍니다. */
async function writeCells(settings: Settings, cells: Record<string, string>) {
  const { results } = await callBridge(settings, {
    action: "write",
    edits: Object.entries(cells).map(([a1, value]) => ({
      sheet: SHEET,
      a1,
      value,
    })),
  });
  if (
    !Array.isArray(results) ||
    results.length === 0 ||
    results.some((result) => !result?.ok)
  )
    throw new Error("운영 시트에 쓰지 못했습니다");
  return Object.fromEntries(
    results.map((result) => [String(result.a1), text(result.before)]),
  );
}

/** 시트의 칸 이름 순서 (Apps Script 가 첫 줄 순서대로 담아 보냅니다) */
function columnsOf(rows: SheetRow[]) {
  const names = Object.keys(rows[0] ?? {});
  return (name: string) => {
    const index = names.indexOf(name);
    if (index < 0) throw new Error(`시트에 ${name} 칸이 없습니다`);
    return columnName(index);
  };
}

/** 고칠 칸의 첫 줄 이름이 맞는지 시트에서 다시 확인 (칸이 옮겨졌는데 엉뚱한 곳에 쓰지 않게) */
async function checkHeaders(
  settings: Settings,
  column: (name: string) => string,
  names: string[],
) {
  const found = await Promise.all(
    names.map((name) => readCell(settings, `${column(name)}1`)),
  );
  if (found.some((value, index) => value !== names[index]))
    throw new Error("시트의 칸 순서가 달라졌습니다");
}

/** 그 id 가 몇 번째 줄인지. 순서로 짐작한 뒤 시트에서 확인하고, id 가 빈 줄이 끼어 있으면 조금 아래까지 찾음 */
async function findRow(
  settings: Settings,
  idColumn: string,
  index: number,
  id: string,
) {
  for (let row = index + 2; row < index + 8; row++)
    if ((await readCell(settings, `${idColumn}${row}`)) === id) return row;
  throw new Error("시트에서 프로젝트 줄을 찾지 못했습니다");
}

/** "이름: 역할" 한 사람을 가리키는 글자. 호칭과 괄호 안 소속은 빼고 견줍니다. */
const personKey = (entry: string) =>
  (entry.split(":")[0] ?? "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s*선생님/g, "")
    .trim();

const splitPeople = (value: string, separator: RegExp) =>
  value
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean);

type PeopleCells = { projectLead: string; members: string };

/** 프로젝트 한 줄의 PM · 참여 칸을 고칩니다. */
async function editPeople(
  settings: Settings,
  projectId: string,
  change: (cells: PeopleCells) => PeopleCells,
) {
  const rows = await fetchRows(settings);
  const index = rows.findIndex((row) => text(row.id) === projectId);
  const target = rows[index];
  if (!target || projectId === NAMES_ROW) return reply({ status: "invalid" });

  const column = columnsOf(rows);
  const [row] = await Promise.all([
    findRow(settings, column("id"), index, projectId),
    checkHeaders(settings, column, ["projectLead", "members", "updatedAt"]),
  ]);
  const at = {
    projectLead: `${column("projectLead")}${row}`,
    members: `${column("members")}${row}`,
  };
  const updatedAt = new Date().toISOString();

  /** 지금 시트에 있다고 알고 있는 내용 */
  let known: PeopleCells = {
    projectLead: text(target.projectLead),
    members: text(target.members),
  };
  let next = change(known);
  // 읽고 쓰는 사이에 다른 사람이 같은 칸을 고쳤으면, 그 내용 위에 다시 고칩니다.
  for (let tries = 0; tries < 3; tries++) {
    if (
      next.projectLead === known.projectLead &&
      next.members === known.members
    )
      break;
    const before = await writeCells(settings, {
      [at.projectLead]: next.projectLead,
      [at.members]: next.members,
      [`${column("updatedAt")}${row}`]: updatedAt,
    });
    const found = {
      projectLead: before[at.projectLead] ?? "",
      members: before[at.members] ?? "",
    };
    const untouched =
      found.projectLead === known.projectLead &&
      found.members === known.members;
    known = next;
    if (untouched) break;
    next = change(found);
  }

  Object.assign(target, known, { updatedAt });
  await saveSnapshot(rows);
  return reply({ status: "ok" });
}

function addPerson(body: SheetRow, settings: Settings) {
  const person = cleanName(body.person);
  const role = clean(text(body.role).replace(/;+/g, " "), 60);
  const isLead = body.cell === "projectLead";
  if (!hasLetter(person)) return reply({ status: "invalid" });
  // PM 칸은 역할을 따로 적는 자리가 없어서 "이름 (소속)" 으로
  const entry = !role
    ? person
    : isLead
      ? `${person} (${role.replace(/[(),:]+/g, " ").trim()})`
      : `${person}: ${role}`;
  const position = /^\d{1,2}$/.test(text(body.at)) ? Number(body.at) : Infinity;

  return editPeople(settings, text(body.project), (cells) => {
    const name = isLead ? "projectLead" : "members";
    const entries = splitPeople(cells[name], isLead ? /[,;]/ : /;/);
    if (entries.some((item) => personKey(item) === personKey(entry)))
      return cells;
    entries.splice(Math.min(position, entries.length), 0, entry);
    return { ...cells, [name]: entries.join(isLead ? ", " : "; ") };
  });
}

function removePerson(body: SheetRow, settings: Settings) {
  const key = personKey(text(body.person));
  if (!key) return reply({ status: "invalid" });
  const without = (value: string, separator: RegExp, glue: string) => {
    const entries = splitPeople(value, separator);
    const kept = entries.filter((item) => personKey(item) !== key);
    return kept.length === entries.length ? value : kept.join(glue);
  };
  return editPeople(settings, text(body.project), (cells) => ({
    projectLead: without(cells.projectLead, /[,;]/, ", "),
    members: without(cells.members, /;/, "; "),
  }));
}

async function addProject(body: SheetRow, settings: Settings) {
  const title = clean(body.title, 160);
  const [startDate, endDate, deadline] = [
    body.startDate,
    body.endDate,
    body.deadline,
  ].map(text) as [string, string, string];
  if (
    !hasLetter(title) ||
    [startDate, endDate, deadline].some((day) => day && !isDay(day)) ||
    (startDate && endDate && endDate < startDate)
  )
    return reply({ status: "invalid" });

  const rows = await fetchRows(settings);
  const last = rows.at(-1);
  if (!last) throw new Error("시트에 기준으로 삼을 줄이 없습니다");
  const column = columnsOf(rows);
  const now = new Date().toISOString();
  const id = `prj_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 6)}`;
  // 짧은 이름 앞의 번호는 시트에서 보는 순서 ("29. 이름")
  const number =
    Math.max(
      0,
      ...rows.map((row) =>
        Number(/^(\d+)\./.exec(text(row.shortName))?.[1] ?? 0),
      ),
    ) + 1;
  const category = clean(body.category, 40);
  const fields: Record<string, string> = {
    id,
    title,
    shortName: `${number}. ${title}`,
    status: "planning",
    visibility: "internal",
    startDate,
    endDate,
    clientOrPartner: clean(body.partner, 80),
    category,
    // 같은 구분의 프로젝트와 같은 색 (시트 · 예전 사이트에서 쓰는 색)
    color:
      text(rows.findLast((row) => text(row.category) === category)?.color) ||
      "#3A444D",
    emphasis: "TRUE",
    progress: "0",
    description: deadline ? `데드라인: ${deadline}` : "",
    createdAt: now,
    updatedAt: now,
    createdBy: "work",
  };
  const names = Object.keys(fields).filter((name) => fields[name]);

  const [lastRow] = await Promise.all([
    findRow(settings, column("id"), rows.length - 1, text(last.id)),
    checkHeaders(settings, column, ["id", "title", "category"]),
  ]);
  const row = lastRow + 1;
  // 마지막 줄 아래가 비어 있을 때만 씁니다 (그사이 다른 사람이 줄을 넣었을 때)
  const taken = await Promise.all(
    ["id", "title"].map((name) => readCell(settings, `${column(name)}${row}`)),
  );
  if (taken.some(Boolean)) throw new Error("시트의 새 줄 자리가 차 있습니다");

  await writeCells(
    settings,
    Object.fromEntries(
      names.map((name) => [`${column(name)}${row}`, fields[name]!]),
    ),
  );
  await saveSnapshot([...rows, fields]);
  return reply({ status: "ok", id });
}

const EDITS = { addPerson, removePerson, addProject };

async function edit(
  action: keyof typeof EDITS,
  body: SheetRow,
  settings: Settings,
) {
  if (!settings.bridge_url || !settings.bridge_secret)
    return reply({ status: "notConnected" });
  try {
    return await EDITS[action](body, settings);
  } catch (error) {
    console.error("[work]", action, error);
    // 시트에는 써졌는데 응답만 못 받았을 수도 있어서, 다음에 볼 때 시트를 다시 읽게 합니다.
    await saveSnapshot().catch(() => {});
    return reply({ status: "failed" });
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
    const isRead = body?.action === "read";
    if (isRead || Object.hasOwn(EDITS, text(body?.action))) {
      if (
        !settings.password_hash ||
        !(await isToken(text(body.token).slice(0, 200), settings))
      )
        return reply({ status: "locked" });
      return isRead
        ? await read(settings)
        : await edit(body.action, body, settings);
    }
    return new Response("Bad Request", { status: 400 });
  } catch (error) {
    console.error("[work]", error);
    return reply({ status: "failed" });
  }
});
