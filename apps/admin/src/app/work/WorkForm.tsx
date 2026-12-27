"use client";

import classNames from "classnames";
import {
  type ChangeEvent,
  type ClipboardEvent,
  useActionState,
  useState,
} from "react";
import type { FormState } from "@/app/actions/auth";
import { Field, FormSection, SubmitButton } from "@/components/forms";
import { Badge } from "@/components/ui";
import { notify } from "@/libs/toast";
import { saveWorkSettings } from "./actions";

const EMPTY = { password: "", bridge_url: "", bridge_secret: "" };
type Values = typeof EMPTY;

/** .env.local 의 이름 → 폼 칸 */
const ENV_FIELDS: Record<string, keyof Values> = {
  WORK_PASSWORD: "password",
  SHEETS_BRIDGE_URL: "bridge_url",
  SHEETS_BRIDGE_SECRET: "bridge_secret",
};

/** 붙여 넣은 글이 .env 줄이면 칸별 값으로 나눕니다. ("이름=값" 이 아니면 빈 객체) */
function parseEnv(text: string) {
  const values: Partial<Values> = {};
  for (const [, key = "", value = ""] of text.matchAll(
    /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/gm,
  )) {
    const field = ENV_FIELDS[key];
    if (field) values[field] = value.replace(/^["']|["']$/g, "");
  }
  return values;
}

/** /work 설정 폼. 저장된 비밀 값은 다시 보여 주지 않으므로 칸은 늘 비어 있고, 채운 칸만 바뀝니다. */
export function WorkForm({
  hasPassword,
  hasBridge,
}: {
  hasPassword: boolean;
  hasBridge: boolean;
}) {
  const [, action] = useActionState<FormState, FormData>(
    async (prev, formData) => {
      const result = await saveWorkSettings(prev, formData);
      notify(result);
      return result;
    },
    {},
  );
  // 저장에 실패해도 입력한 값이 남도록 직접 들고 있습니다. (React 는 action 이 끝나면 폼을 비움)
  const [values, setValues] = useState(EMPTY);
  const field = (name: keyof Values) => ({
    name,
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setValues((prev) => ({ ...prev, [name]: event.target.value })),
  });
  /** .env.local 의 세 줄을 아무 칸에나 붙여 넣으면 알아서 나눠 넣습니다. */
  const pasteEnv = (event: ClipboardEvent) => {
    const pasted = parseEnv(event.clipboardData.getData("text"));
    if (Object.keys(pasted).length === 0) return;
    event.preventDefault();
    setValues((prev) => ({ ...prev, ...pasted }));
  };
  const status = (ready: boolean) => (
    <div>
      <Badge tone={ready ? "strong" : "muted"} dot>
        {ready ? "설정됨" : "아직 없음"}
      </Badge>
    </div>
  );
  const keep = "비워 두면 지금 값을 그대로 씁니다.";

  return (
    <form
      action={action}
      onPaste={pasteEnv}
      className={classNames("flex flex-col gap-3")}
    >
      <FormSection
        title="비밀번호"
        description="/work 를 열 때 넣는 비밀번호입니다. 한 번 열면 그 브라우저에서 30일 동안 유지됩니다."
      >
        <div className={classNames("max-w-xl", "flex flex-col gap-6")}>
          {status(hasPassword)}
          <Field
            label={hasPassword ? "새 비밀번호" : "비밀번호"}
            {...field("password")}
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            hint={
              hasPassword
                ? `${keep} 바꾸면 모두 다시 입력해야 합니다.`
                : "짧으면 추측하기 쉽습니다. 8자 이상을 권합니다."
            }
          />
        </div>
      </FormSection>

      <FormSection
        title="운영 시트 연결"
        description="시트를 읽어 오는 Apps Script 웹앱입니다. 시트 주소와는 다릅니다. .env.local 의 세 줄을 복사해 아무 칸에나 붙여 넣으면 나눠서 채워집니다."
      >
        <div className={classNames("max-w-xl", "flex flex-col gap-6")}>
          {status(hasBridge)}
          <Field
            label="Apps Script 주소"
            {...field("bridge_url")}
            type="url"
            autoComplete="off"
            placeholder="https://script.google.com/…"
            hint={hasBridge ? keep : undefined}
          />
          <Field
            label="비밀 문자열"
            {...field("bridge_secret")}
            type="password"
            autoComplete="new-password"
            hint={hasBridge ? keep : undefined}
          />
        </div>
      </FormSection>

      <div
        className={classNames(
          "sticky bottom-3 z-10",
          "flex justify-end",
          "p-2",
          "rounded-2xl bg-sheet/80 backdrop-blur-md",
        )}
      >
        <SubmitButton size="md" pendingText="저장 중…">
          저장
        </SubmitButton>
      </div>
    </form>
  );
}
