import "server-only";

import { type Locale, localized } from "@/i18n";
import { getPeopleGroups } from "./content";
import { mediaUrl } from "./media";
import { readWork, type WorkRow } from "./work-lock";

/**
 * 내부용 진행 현황(/work) 데이터. 연구실 운영 시트의 ops_projects 탭을 화면에 쓰는 모양으로 바꿉니다.
 * 고치는 곳은 시트이고, 여기서는 읽기만 합니다. 시트에서 고친 내용은 최대 5분 뒤 반영됩니다.
 *
 * 비밀번호를 넣은 사람에게만 내용이 옵니다(work-lock.ts). 메모 · 연락 기록 · 이메일 · 링크 · 일정은
 * Edge Function(supabase/functions/work 의 pickRow)에서 걸러 여기까지 오지 않습니다. 칸을 늘릴 때 주의하세요.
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
  /** 구분 ("자체 프로젝트", "전시 프로젝트" …). "In Contact" 이면 연락 중인 곳 */
  category: string;
  /** 컨소시엄 · 협력기관. 연락 중인 곳은 부서 · 담당자 */
  partner: string;
  leads: string[];
  members: { id: string; role: string }[];
  updated: string;
};

export type WorkPerson = { name: string; role: string; image: string | null };

/** contact = 프로젝트 전에 연락 중인 곳, planning = 아직 시작 · 종료 날짜가 없는 프로젝트 */
export type WorkGroup = "active" | "contact" | "upcoming" | "planning" | "done";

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

/**
 * /work 에 보이지 않게 가린 예전 프로젝트 (시트 ops_projects 의 id).
 * 시트 내용은 그대로 두고 화면에서만 뺍니다. 다시 보이게 하려면 그 줄을 지웁니다.
 * 레포가 공개라 프로젝트 이름은 적지 않습니다. (시트에서 id 로 찾기)
 */
const HIDDEN_PROJECTS = new Set([
  "prj_mrhop8oj_iqgq9x",
  "prj_mrhopg64_lh8hyu",
  "prj_mrhopthu_k19rmb",
  "prj_mrhoq1bo_91e5tf",
  "prj_mrhoq8rp_zq3pmm",
  "prj_mrhsx5k3_dsilgq",
  "prj_mrht382w_am5pe3",
  "prj_mrht8qz2_kndq44",
  "prj_mrlp36kx_3s7z9j",
  "prj_mrm2mcw7_ererl8",
  "prj_msegklf9_kuoys3",
  "prj_mseglbss_d1zkud",
  "prj_mtbnpmsz_0a1xm7",
  "prj_mtbpak27_pffvu8",
  "prj_mtk17pz6_k2vo5s",
]);

const DAY = 86_400_000;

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

/** 시트 한 줄의 글자 → 날짜 · 사람 목록 */
function parseRow(row: WorkRow): SheetProject {
  const title = text(row.title);
  return {
    id: text(row.id),
    // 시트의 짧은 이름 앞 번호("4. Robotics …")는 정렬용이라 뺌
    name: text(row.shortName).replace(/^\d+\.\s*/, "") || title,
    nameEn: text(row.titleEn),
    status: text(row.status),
    start: toDay(row.startDate),
    end: toDay(row.endDate),
    startNote: row.startNote,
    category: row.category,
    partner: row.partner,
    leads: splitList(row.projectLead, /[,;]/),
    // "yeju-chung: UX; heeyun-sul: Proto"
    members: splitList(row.members, /;/).map((entry) => {
      const [id = "", ...role] = entry.split(":");
      return { id: id.trim(), role: role.join(":").trim() };
    }),
    updated: toDay(row.updatedAt),
  };
}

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
  if (project.category.toLowerCase() === "in contact") return "contact";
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

/** 진행 현황 전체. 비밀번호를 넣지 않은 방문자에게는 { status: "locked" } 만 돌아갑니다. */
export async function getWork(locale: Locale) {
  const result = await readWork();
  if (result.status !== "ok") return result;
  const lookup = await getPersonLookup(locale);
  return {
    status: "ok",
    ...buildWork(
      result.rows.map(parseRow).filter((row) => !HIDDEN_PROJECTS.has(row.id)),
      lookup,
      locale,
    ),
  } as const;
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
