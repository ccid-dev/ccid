import type { Metadata } from "next";
import { AdminPage, LoadError } from "@/components/ui";
import { requireMaster } from "@/libs/auth";
import { createClient } from "@/libs/supabase/server";
import { WorkForm } from "./WorkForm";

export const metadata: Metadata = { title: "Work Page" };

/** 내부용 진행 현황(/work) 설정 (메인테이너): 비밀번호 · 운영 시트 연결 */
export default async function WorkSettingsPage() {
  await requireMaster();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_settings")
    .select("has_password, has_bridge, updated_at")
    .eq("id", 1)
    .maybeSingle();

  return (
    <AdminPage
      title="Work Page"
      description="연구실 내부용 진행 현황 페이지(/work)의 비밀번호와 시트 연결을 정합니다. 프로젝트 내용은 운영 시트에서 고칩니다."
    >
      {error ? (
        <LoadError message={error.message} />
      ) : (
        <WorkForm
          key={data?.updated_at ?? "new"}
          hasPassword={data?.has_password ?? false}
          hasBridge={data?.has_bridge ?? false}
        />
      )}
    </AdminPage>
  );
}
