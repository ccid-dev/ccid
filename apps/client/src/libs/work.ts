import "server-only";

import { type Locale, localized } from "@/i18n";
import { getPeopleGroups } from "./content";
import { mediaUrl } from "./media";
import { readWork, type WorkRow } from "./work-lock";

/**
 * 내부용 진행 현황(/work) 데이터. 연구실 운영 시트의 ops_projects 탭을 화면에 쓰는 모양으로 바꿉니다.
 * 내용은 모두 시트에 있습니다. 화면에서 사람 · 프로젝트를 넣고 빼면 시트가 바뀌고(app/[lang]/work/actions.ts),
 * 시트에서 직접 고친 내용은 최대 5분 뒤 반영됩니다.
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
  /** 시트 description 칸의 "데드라인: …" 줄 ("2027년 1월 7일", "2027년 1월 말", "2027-01-07") */
  deadline: string;
  /** 구분 ("자체 프로젝트", "전시 프로젝트" …). "In Contact" 이면 연락 중인 곳 */
  category: string;
  /** 컨소시엄 · 협력기관. 연락 중인 곳은 부서 · 팀 */
  partner: string;
  leads: string[];
  members: { id: string; role: string }[];
  updated: string;
};

/** 시트에서 사람이 적힌 칸 */
export type WorkCell = "projectLead" | "members";

export type WorkPerson = {
  /** 시트에 적힌 그대로의 이름 ("gildong-hong", "홍길동 선생님") */
  id: string;
  name: string;
  role: string;
  image: string | null;
  /** 빼고 되돌릴 때 원래 자리에 넣기 위한 값: 칸 · 그 칸에서 몇 번째 · 시트에 적힌 역할 */
  source?: { cell: WorkCell; at: number; role: string };
  /** 시트의 리드 칸에 있는 사람. PM 이 따로 적힌 프로젝트에서만 표시합니다. */
  isLead?: boolean;
};

/** 프로젝트에 넣을 수 있는 사람 */
export type WorkCandidate = Pick<WorkPerson, "id" | "name" | "role" | "image">;

export type WorkDeadline = {
  /** 시간축에 놓을 날짜. 날짜로 못 읽으면 "" */
  date: string;
  /** "1월 말" 처럼 날짜가 정확하지 않은 것 */
  isMonthEnd: boolean;
  /** 시트에 적힌 그대로 */
  note: string;
};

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
  /** startNote 를 시간축에 놓을 날짜로 읽은 값. 못 읽으면 "" */
  startFrom: string;
  deadline: WorkDeadline | null;
  category: string;
  partner: string;
  /** 기간 중 지나온 비율 (0–100). 기간이 없으면 null */
  percent: number | null;
  /** 리드 칸의 사람 + 참여 칸에서 역할이 PM 인 사람 */
  pm: WorkPerson[];
  /** PM 이 아닌 나머지 참여한 사람 */
  tf: WorkPerson[];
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

/**
 * 시트에서 국문 이름표가 적힌 줄의 id. partner(clientOrPartner) 칸에 "juwan-kim: 이름; …" 으로 적습니다.
 * People 의 국문 칸을 채우면 공개 페이지까지 바뀌고 레포는 공개라서, 이 페이지에서만 쓸 이름은 시트에 둡니다.
 */
const NAMES_ROW = "work_names";

/** 화면에 나오는 프로젝트만 고칠 수 있게 */
export const isEditable = (id: string) =>
  id !== "" && id !== NAMES_ROW && !HIDDEN_PROJECTS.has(id);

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

/** "2027년 3월" → 2027-03-01, "2027년 하반기" → 2027-07-01. 해만 있거나 다른 말이면 "" */
function toStartDay(note: string) {
  const [, year, month, half] =
    /(\d{4})년\s*(?:(\d{1,2})월|(상반기|하반기))/.exec(note) ?? [];
  if (!year) return "";
  const at = month ? Number(month) : half === "상반기" ? 1 : 7;
  return at >= 1 && at <= 12 ? `${year}-${String(at).padStart(2, "0")}-01` : "";
}

/** "2027-01-07" · "2027년 1월 7일" · "2027년 1월 말". 다른 말이면 적힌 글자만 보여 줌 */
function toDeadline(note: string): WorkDeadline | null {
  if (!note) return null;
  const [, year = "", month = "", date] =
    /(\d{4})(?:-|년\s*)(\d{1,2})(?:-|월\s*)(\d{1,2}|말)/.exec(note) ?? [];
  if (!date || Number(month) < 1 || Number(month) > 12)
    return { date: "", isMonthEnd: false, note };
  const isMonthEnd = date === "말";
  const at = new Date(
    isMonthEnd
      ? Date.UTC(Number(year), Number(month), 0)
      : Date.UTC(Number(year), Number(month) - 1, Number(date)),
  );
  return { date: at.toISOString().slice(0, 10), isMonthEnd, note };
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
  // 시트의 짧은 이름 앞 번호("4. Robotics …")는 정렬용이라 뺌
  const shortName = text(row.shortName).replace(/^\d+\.\s*/, "");
  return {
    id: text(row.id),
    // 정식 제목으로 보여 줌. 연락 중인 곳은 회사 이름만 (부서는 partner 에서)
    name:
      (row.category.toLowerCase() === "in contact" ? shortName : title) ||
      title ||
      shortName,
    nameEn: text(row.titleEn),
    status: text(row.status),
    start: toDay(row.startDate),
    end: toDay(row.endDate),
    startNote: row.startNote,
    deadline: text(row.deadline),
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

type People = Awaited<ReturnType<typeof getPeopleGroups>>[number]["people"];

/** 시트의 사람 표기 → 화면에 쓰는 이름 · 사진. 이름은 언어와 상관없이 국문으로 씁니다. */
function getPersonLookup(people: People, names: Map<string, string>) {
  const bySlug = new Map(
    people.map((person) => [slug(person.name_en), person] as const),
  );
  const nameOf = (person: People[number]) =>
    names.get(slug(person.name_en)) ?? localized(person, "name", "ko");
  // 시트에 국문 이름으로 적힌 사람도 People 에 있으면 사진을 찾음
  const byName = new Map(people.map((person) => [nameOf(person), person]));
  return (id: string, role = ""): WorkPerson => {
    const person = bySlug.get(id);
    if (person)
      return {
        id,
        name: nameOf(person),
        role,
        image: mediaUrl(person.image),
      };
    // People 에 없는 사람: "gildong-hong" → "Gildong Hong", 시트에 이름으로 적힌 사람은 호칭(선생님)만 뺌
    const label = /^[a-z0-9-]+$/.test(id)
      ? id.replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase())
      : id.replace(/\s*선생님/g, "");
    // "이름 (소속)" 의 괄호는 이름 아래 비고로
    const [, name = label, note = ""] =
      /^(.+?)\s*\(([^)]+)\)$/.exec(label) ?? [];
    const image = byName.get(name)?.image;
    return {
      id,
      name: names.get(id) ?? name,
      role: role || note,
      image: image ? mediaUrl(image) : null,
    };
  };
}

/** 총괄과 이미 연구실을 떠난 사람은 고르는 목록에 넣지 않음 */
const NOT_CANDIDATES = new Set(["director", "former_advisor", "alumni"]);

/** 프로젝트에 넣을 때 고르는 목록: People 에 있는 사람 + 화면에 나오는 프로젝트에 이름으로만 적힌 사람 */
function buildCandidates(
  people: People,
  projects: WorkProject[],
  lookup: ReturnType<typeof getPersonLookup>,
): WorkCandidate[] {
  const listed = new Map(
    people
      .filter(({ category }) => !NOT_CANDIDATES.has(category))
      .map((person) => lookup(slug(person.name_en)))
      .map((person) => [person.name, person] as const),
  );
  const others = new Map<string, WorkCandidate>();
  for (const project of projects)
    for (const { id, name, role, image } of [...project.pm, ...project.tf]) {
      // 비고가 그 프로젝트에서 맡은 일("OO 디자인 시스템" 의 "디자인 시스템")이면 가져가지 않음
      const note = project.name.includes(role) ? "" : role;
      const person = listed.get(name);
      if (person) {
        listed.set(name, { ...person, role: note || person.role });
        continue;
      }
      others.set(name, {
        // 호칭 · 소속은 떼고 이름만. 영문으로 이어 적은 이름("gildong-hong")은 그대로
        id: /^[a-z0-9-]+$/.test(id) ? id : name,
        name,
        role: note || (others.get(name)?.role ?? ""),
        image,
      });
    }
  return [...listed.values(), ...others.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "ko"),
  );
}

function groupOf(project: SheetProject, day: string): WorkGroup {
  if (project.status === "completed") return "done";
  if (project.category.toLowerCase() === "in contact") return "contact";
  if (!project.start && !project.end) return "planning";
  if (project.status === "planning" && !project.start) return "upcoming";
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
  const rows = result.rows.map(parseRow);
  const names = splitList(
    rows.find((row) => row.id === NAMES_ROW)?.partner,
    /[;\n]/,
  ).map((entry) => {
    const [id = "", name = ""] = entry.split(":");
    return [id.trim(), name.trim()] as const;
  });
  const people = (await getPeopleGroups()).flatMap((group) => group.people);
  const lookup = getPersonLookup(
    people,
    new Map(names.filter(([id, name]) => id && name)),
  );
  const work = buildWork(
    rows.filter((row) => isEditable(row.id)),
    lookup,
    locale,
  );
  return {
    status: "ok",
    ...work,
    candidates: buildCandidates(people, work.projects, lookup),
    categories: [
      ...new Set(work.projects.map(({ category }) => category)),
    ].filter(Boolean),
  } as const;
}

function buildWork(
  rows: SheetProject[],
  lookup: ReturnType<typeof getPersonLookup>,
  locale: Locale,
) {
  const day = today();

  const projects = rows.map((row): WorkProject => {
    // 영어 화면에서 이름이 한글뿐이면 영문 제목으로
    const name =
      locale === "en" && /[가-힣]/.test(row.name) && row.nameEn
        ? row.nameEn
        : row.name;
    // 총괄은 모든 프로젝트에 같은 사람이라 화면에 적지 않음 (시트에는 그대로 둠)
    const members = row.members
      .map(({ id, role }, at) => ({
        ...lookup(id, role),
        source: { cell: "members" as const, at, role },
      }))
      .filter(({ source }) => !source.role.startsWith("총괄"));
    const isPm = ({ role }: WorkPerson) => /^PM\b/i.test(role);
    const named = members.filter(isPm).map((person) => ({
      ...person,
      // PM 자리에 나오므로 역할에서는 뺌 ("PM · 2D to 3D" → "2D to 3D")
      role: person.role.replace(/^PM\b[\s·,/]*/i, ""),
    }));
    const pm: WorkPerson[] = [
      ...row.leads.map((id, at) => ({
        ...lookup(id),
        source: { cell: "projectLead" as const, at, role: "" },
        isLead: named.length > 0,
      })),
      ...named,
    ];
    return {
      id: row.id,
      name,
      fullName: row.nameEn && row.nameEn !== name ? row.nameEn : null,
      group: groupOf(row, day),
      start: row.start,
      end: row.end,
      startNote: row.startNote,
      startFrom: toStartDay(row.startNote),
      deadline: toDeadline(row.deadline),
      category: row.category,
      partner: row.partner,
      percent: percentOf(row, day),
      pm,
      tf: members.filter(
        (person) =>
          !isPm(person) && !pm.some(({ name }) => name === person.name),
      ),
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
