import "server-only";

import { unstable_cache } from "next/cache";
import { type Locale, localized } from "@/i18n";
import { getPeopleGroups } from "./content";
import { mediaUrl } from "./media";
import { hasWorkAccess, isWorkLockReady } from "./work-lock";

/**
 * 내부용 진행 현황(/work) 데이터.
 * 연구실 운영 시트의 ops_projects 탭을 Apps Script 웹앱으로 읽습니다. 고치는 곳은 시트이고, 여기서는 읽기만 합니다.
 *
 * 비밀번호를 넣은 사람만 볼 수 있고(work-lock.ts), 그래도 시트에서 아래 SheetProject 칸만 골라 씁니다.
 * 설명 · 메모 · 연락 기록 · 이메일 · 링크 · 일정은 화면은 물론 캐시에도 남기지 않습니다. 칸을 늘릴 때 주의하세요.
 */
type SheetProject = {
  id: string;
  name: string;
  nameEn: string;
  status: string;
  /** YYYY-MM-DD (한국 날짜). 없으면 "" */
  start: string;
  end: string;
  /** 날짜로 적기 어려운 시작 시기 ("2027년 하반기"). 시트 description 칸의 "시작 시기: …" 줄 */
  startNote: string;
  /** 구분 ("자체 프로젝트", "전시 프로젝트" …) */
  category: string;
  /** 컨소시엄 · 협력기관 */
  partner: string;
  leads: string[];
  members: { id: string; role: string }[];
  updated: string;
};

export type WorkPerson = { name: string; role: string; image: string | null };

/** planning = 아직 시작 · 종료 날짜가 없는 프로젝트 */
export type WorkGroup = "active" | "upcoming" | "planning" | "done";

export type WorkProject = {
  id: string;
  name: string;
  /** 한 줄 이름과 다를 때만 있는 정식 제목 */
  fullName: string | null;
  group: WorkGroup;
  start: string;
  end: string;
  startNote: string;
  category: string;
  partner: string;
  /** 기간 중 지나온 비율 (0–100). 기간이 없으면 null */
  percent: number | null;
  leads: WorkPerson[];
  members: WorkPerson[];
};

const DAY = 86_400_000;
const REVALIDATE_SECONDS = 300;

const text = (value: unknown) => String(value ?? "").trim();

const seoulDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" });

/** 시트의 날짜 칸은 "2026-08-01" 또는 한국 자정의 UTC 시각으로 옵니다 → 한국 날짜로 맞춤 */
function toDay(value: unknown) {
  const raw = text(value);
  if (!raw || /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? "" : seoulDay.format(date);
}

export const today = () => seoulDay.format(new Date());

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const splitList = (value: unknown, separator: RegExp) =>
  text(value)
    .split(separator)
    .map((item) => item.trim())
    .filter(Boolean);

/** 시트 한 줄 → 화면에 쓰는 칸만 */
function pickProject(row: Record<string, unknown>): SheetProject {
  const title = text(row.title);
  return {
    id: text(row.id),
    // 시트의 짧은 이름 앞 번호("4. Robotics …")는 정렬용이라 뺌
    name: text(row.shortName).replace(/^\d+\.\s*/, "") || title,
    nameEn: text(row.titleEn),
    status: text(row.status),
    start: toDay(row.startDate),
    end: toDay(row.endDate),
    startNote:
      /^\s*시작 시기\s*:\s*(.+)$/m.exec(text(row.description))?.[1]?.trim() ??
      "",
    category: text(row.category),
    partner: text(row.clientOrPartner),
    leads: splitList(row.projectLead, /[,;]/),
    // "yeju-chung: UX; heeyun-sul: Proto"
    members: splitList(row.members, /;/).map((entry) => {
      const [id = "", ...role] = entry.split(":");
      return { id: id.trim(), role: role.join(":").trim() };
    }),
    updated: toDay(row.updatedAt),
  };
}

const readSheet = unstable_cache(
  async (): Promise<SheetProject[]> => {
    const response = await fetch(text(process.env.SHEETS_BRIDGE_URL), {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        secret: text(process.env.SHEETS_BRIDGE_SECRET),
        action: "opsGetAll",
      }),
      cache: "no-store",
      // Apps Script 는 보통 5초쯤 걸리고 가끔 멈춥니다.
      signal: AbortSignal.timeout(25_000),
    });
    // 오류일 때 200 으로 HTML 이 오기도 해서 JSON 인지까지 확인
    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      projects?: Record<string, unknown>[];
    } | null;
    if (!data?.ok || !data.projects)
      throw new Error(`운영 시트를 읽지 못했습니다 (${response.status})`);
    return data.projects
      .filter(
        (row) =>
          text(row.id) &&
          !text(row.deletedAt) &&
          text(row.status) !== "archived",
      )
      .map(pickProject);
  },
  // 칸을 바꾸면 번호를 올립니다 (예전 모양으로 저장된 캐시를 쓰지 않게)
  ["work-projects-v2"],
  { revalidate: REVALIDATE_SECONDS },
);

/** 시트의 사람 표기(영문 이름을 이은 "juwan-kim") ↔ People 의 영문 이름 */
const slug = (name: string) =>
  name
    .replace(/^prof\.\s*/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

async function getPersonLookup(locale: Locale) {
  const people = (await getPeopleGroups()).flatMap((group) => group.people);
  const bySlug = new Map(
    people.map((person) => [slug(person.name_en), person] as const),
  );
  return (id: string, role = ""): WorkPerson => {
    const person = bySlug.get(id);
    if (person)
      return {
        name: localized(person, "name", locale),
        role,
        image: mediaUrl(person.image),
      };
    // People 에 없는 사람: "sara-kang" → "Sara Kang", 시트에 이름으로 적힌 사람("이태헌 선생님")은 그대로
    const name = /^[a-z0-9-]+$/.test(id)
      ? id.replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase())
      : id;
    return { name, role, image: null };
  };
}

function groupOf(project: SheetProject, day: string): WorkGroup {
  if (project.status === "completed") return "done";
  if (!project.start && !project.end) return "planning";
  if (project.status === "planning") return "upcoming";
  if (project.end && project.end < day) return "done";
  return project.start > day ? "upcoming" : "active";
}

function percentOf({ start, end }: SheetProject, day: string) {
  if (!start || !end) return null;
  const total = daysBetween(start, end);
  if (total <= 0) return day >= end ? 100 : 0;
  const passed = (daysBetween(start, day) / total) * 100;
  return Math.max(0, Math.min(100, Math.round(passed)));
}

/** 진행 현황 전체. 잠금을 여기서 확인하므로, 비밀번호를 넣지 않은 방문자에게는 내용이 나가지 않습니다. */
export async function getWork(locale: Locale) {
  if (!isWorkLockReady()) return { status: "notReady" } as const;
  if (!(await hasWorkAccess())) return { status: "locked" } as const;
  if (!text(process.env.SHEETS_BRIDGE_URL))
    return { status: "notConnected" } as const;
  try {
    const [rows, lookup] = await Promise.all([
      readSheet(),
      getPersonLookup(locale),
    ]);
    return { status: "ok", ...buildWork(rows, lookup, locale) } as const;
  } catch (error) {
    console.error("[work]", error);
    return { status: "failed" } as const;
  }
}

function buildWork(
  rows: SheetProject[],
  lookup: Awaited<ReturnType<typeof getPersonLookup>>,
  locale: Locale,
) {
  const day = today();

  const projects = rows.map((row): WorkProject => {
    // 영어 화면에서 이름이 한글뿐이면 영문 제목으로
    const name =
      locale === "en" && /[가-힣]/.test(row.name) && row.nameEn
        ? row.nameEn
        : row.name;
    return {
      id: row.id,
      name,
      fullName: row.nameEn && row.nameEn !== name ? row.nameEn : null,
      group: groupOf(row, day),
      start: row.start,
      end: row.end,
      startNote: row.startNote,
      category: row.category,
      partner: row.partner,
      percent: percentOf(row, day),
      leads: row.leads.map((id) => lookup(id)),
      members: row.members.map(({ id, role }) => lookup(id, role)),
    };
  });

  return {
    projects,
    day,
    updated: rows.reduce(
      (max, row) => (row.updated > max ? row.updated : max),
      "",
    ),
  };
}
