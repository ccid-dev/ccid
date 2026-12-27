"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { allowOnce, clientIp, MINUTE } from "@/libs/talk/guard";
import { isEditable, type WorkCell } from "@/libs/work";
import {
  editWork,
  unlockWithPassword,
  type WorkEditStatus,
} from "@/libs/work-lock";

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

/**
 * 화면에서 시트를 고치는 동작. 비밀번호로 연 사람만 할 수 있고(Edge Function 이 표를 확인), 값도 함수에서 다시 다듬습니다.
 * 같은 응답에서 화면이 새 내용으로 다시 그려집니다. (refresh)
 */
async function edit(
  body: Parameters<typeof editWork>[0],
): ReturnType<typeof editWork> {
  const ip = clientIp({ headers: await headers() });
  if (!allowOnce("work:edit", ip, { limit: 200, windowMs: 10 * MINUTE }))
    return { status: "busy" };
  const result = await editWork(body);
  refresh();
  return result;
}

export async function addPerson(input: {
  project: string;
  cell: WorkCell;
  person: string;
  role: string;
  /** 그 칸에서 몇 번째에 넣을지. 없으면 맨 뒤 */
  at?: number;
}): Promise<WorkEditStatus> {
  const project = String(input.project);
  if (!isEditable(project)) return "invalid";
  const { status } = await edit({
    action: "addPerson",
    project,
    cell: input.cell === "projectLead" ? "projectLead" : "members",
    person: String(input.person),
    role: String(input.role),
    at: String(input.at ?? ""),
  });
  return status;
}

export async function removePerson(input: {
  project: string;
  person: string;
}): Promise<WorkEditStatus> {
  const project = String(input.project);
  if (!isEditable(project)) return "invalid";
  const { status } = await edit({
    action: "removePerson",
    project,
    person: String(input.person),
  });
  return status;
}

export async function addProject(
  formData: FormData,
): Promise<{ status: WorkEditStatus; id?: string }> {
  const value = (name: string) => String(formData.get(name) ?? "").trim();
  return edit({
    action: "addProject",
    title: value("title"),
    category: value("newCategory") || value("category"),
    partner: value("partner"),
    startDate: value("startDate"),
    endDate: value("endDate"),
    deadline: value("deadline"),
  });
}
