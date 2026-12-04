// /agent-tune 튜닝 화면의 내용: 상황 설명 · 조절 항목(이름 · 설명 · 범위).
// 슬라이더 범위나 설명 문구를 바꿀 때는 이 파일만 고치면 됩니다. (화면 · 스타일은 AgentTuner.tsx)

import type { BlobPreset, BlobSituation } from "@/components/agent-blob";

/** 상황 이름 · 언제인지 */
export const SITUATION_INFO: Record<
  BlobSituation,
  { name: string; when: string }
> = {
  idle: {
    name: "기본",
    when: "아무 동작이 없을 때의 평소 모습이에요. 헤더에 떠 있는 기본 상태예요.",
  },
  hover: {
    name: "올림",
    when: "마우스를 구 위에 올렸을 때예요. 닫혀 있는 구에서만 보여요.",
  },
  press: {
    name: "누름",
    when: "구를 누르고 있는 동안이에요. 손을 떼면 hover 로 돌아가요.",
  },
  listening: {
    name: "듣기",
    when: "대화 창을 열면 처음 되는 상태예요. 사용자의 말을 듣는 중이고, 목소리 크기에 반응해요.",
  },
  thinking: {
    name: "생각",
    when: "사용자가 말을 마치고 에이전트가 답을 준비하는 동안이에요.",
  },
  speaking: {
    name: "말하기",
    when: "에이전트가 답을 말하는 동안이에요. 에이전트 목소리 크기에 반응해요.",
  },
};

/** 상황 탭 묶음: 언제 쓰이는지 */
export const SITUATION_GROUPS: { title: string; items: BlobSituation[] }[] = [
  { title: "닫힌 구 · 손으로 건드릴 때", items: ["idle", "hover", "press"] },
  {
    title: "대화 창 · 대화할 때",
    items: ["listening", "thinking", "speaking"],
  },
];

export type Field<K extends string> = {
  key: K;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
};

export const PRESET_GROUPS: {
  title: string;
  fields: Field<keyof BlobPreset>[];
}[] = [
  {
    title: "흐름",
    fields: [
      {
        key: "spin",
        label: "흐름 빠르기",
        hint: "시간 배속 (원본 spin)",
        min: 0,
        max: 3,
        step: 0.01,
      },
      {
        key: "boost",
        label: "움직임 세기",
        hint: "물결 · 색 움직임 (0 = 거의 멈춤)",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "flowScale",
        label: "물결 크기",
        hint: "",
        min: 0.15,
        max: 4,
        step: 0.01,
      },
    ],
  },
  {
    title: "모양",
    fields: [
      {
        key: "scale",
        label: "크기",
        hint: "1 = 원래 크기",
        min: 0.5,
        max: 1.5,
        step: 0.01,
      },
      {
        key: "breathe",
        label: "숨쉬기",
        hint: "커졌다 작아지는 폭",
        min: 0,
        max: 0.1,
        step: 0.001,
      },
    ],
  },
  {
    title: "질감",
    fields: [
      {
        key: "softness",
        label: "부드러움",
        hint: "색 경계가 녹아드는 정도",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "colorRandom",
        label: "불규칙함",
        hint: "색 경계가 흐트러지는 정도",
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
  },
  {
    title: "빛",
    fields: [
      {
        key: "intensity",
        label: "채도 · 대비",
        hint: "0 = 원본 cursor",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "brightness",
        label: "밝기",
        hint: "",
        min: 0.5,
        max: 1.6,
        step: 0.01,
      },
      {
        key: "glow",
        label: "빛",
        hint: "테두리 · 안쪽 빛",
        min: 0,
        max: 2.2,
        step: 0.01,
      },
      {
        key: "haze",
        label: "빛번짐",
        hint: "구 둘레",
        min: 0,
        max: 1.5,
        step: 0.01,
      },
    ],
  },
];

export type BaseSection = "flow" | "panel" | "morph" | "voice" | "motion";
export const BASE_GROUPS: {
  title: string;
  section: BaseSection;
  fields: Field<string>[];
}[] = [
  {
    title: "색 영역",
    section: "flow",
    fields: [
      {
        key: "areaA",
        label: "위 색 넓이",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "areaB",
        label: "아래 색 넓이",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "areaC",
        label: "옆 색 넓이",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "areaWarm",
        label: "가운데 색 넓이",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "areaRim",
        label: "테두리 색 세기",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "opacity",
        label: "불투명도",
        hint: "",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "flowSpeed",
        label: "물결 속도",
        hint: "원본 flowSpeed",
        min: 0,
        max: 1.28,
        step: 0.01,
      },
    ],
  },
  {
    title: "모달(대화 창)",
    section: "panel",
    fields: [
      {
        key: "radius",
        label: "모서리 둥글기",
        hint: "px",
        min: 0,
        max: 60,
        step: 1,
      },
      {
        key: "fill",
        label: "구 크기 (지금은 쓰지 않음)",
        hint: "구 그림을 펼치는 방식으로 바뀌어 아래 '구 그림 펼침'이 대신함",
        min: 0.5,
        max: 3,
        step: 0.01,
      },
      {
        key: "veil",
        label: "흰 덮개",
        hint: "글자가 잘 보이도록 (0–1)",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "fit",
        label: "구 그림 펼침",
        hint: "구가 그려진 그림 한 장을 창에 펼침. 1 = 구 전체가 창 안에(분홍 가장자리 빛까지) · 1.41 = 구 가운데만 창을 가득 덮음",
        min: 0.8,
        max: 2,
        step: 0.01,
      },
      {
        key: "rim",
        label: "가장자리 보라",
        hint: "창 둘레 안쪽에 깔리는 진보라(구 색 B)의 진하기 — 밝은 배경과 창이 구분되게 (0–1)",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "rimWidth",
        label: "가장자리 보라 폭",
        hint: "보라가 안쪽으로 옅어지며 들어오는 폭 (px)",
        min: 4,
        max: 120,
        step: 1,
      },
      {
        key: "rimBlur",
        label: "가장자리 흐림",
        hint: "창 둘레 쪽 구 그림을 흐리는 정도 (px) — 둘레에서 가장 흐리고 안쪽으로 갈수록 또렷 (0 = 끔)",
        min: 0,
        max: 48,
        step: 1,
      },
    ],
  },
  {
    title: "열고 닫는 모션 (구 ↔ 대화 창)",
    section: "morph",
    fields: [
      {
        key: "openDuration",
        label: "여는 시간 (초)",
        hint: "구 → 창으로 커지는 데 걸리는 시간. 짧을수록 커지는 속도와 가속이 함께 커짐",
        min: 0.2,
        max: 3,
        step: 0.05,
      },
      {
        key: "duration",
        label: "닫는 시간 (초)",
        hint: "창 → 구로 돌아가는 데 걸리는 시간. 여는 곡선을 거꾸로 재생함",
        min: 0.3,
        max: 3,
        step: 0.05,
      },
      {
        key: "stretch",
        label: "늘어남",
        hint: "움직이는 방향으로 늘어나는 정도 (squash & stretch)",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "wobble",
        label: "젤리 출렁임",
        hint: "가장자리가 출렁이는 정도",
        min: 0,
        max: 1.5,
        step: 0.01,
      },
      {
        key: "neck",
        label: "끈적한 목",
        hint: "떠난 자리와 이어지는 목의 굵기 (px, 0 = 없음)",
        min: 0,
        max: 160,
        step: 1,
      },
      {
        key: "edge",
        label: "가장자리 빛",
        hint: "창 가장자리 안쪽이 밝아지는 정도",
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
  },
  {
    title: "음성 반응 (listening · speaking)",
    section: "voice",
    fields: [
      {
        key: "levelScale",
        label: "크기 반응",
        hint: "소리가 클수록 커지는 정도",
        min: 0,
        max: 0.5,
        step: 0.005,
      },
      {
        key: "levelHaze",
        label: "빛번짐 반응",
        hint: "소리가 클수록 빛번짐이 커지는 정도",
        min: 0,
        max: 1.5,
        step: 0.01,
      },
      {
        key: "levelBrightness",
        label: "밝기 반응",
        hint: "소리가 클수록 밝아지는 정도",
        min: 0,
        max: 0.5,
        step: 0.01,
      },
      {
        key: "levelIntensity",
        label: "채도 반응",
        hint: "소리가 클수록 채도 · 대비가 올라가는 정도",
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "panelBoost",
        label: "열린 창 반응 배율",
        hint: "대화 창으로 펼쳐졌을 때 밝기 · 채도 반응을 몇 배로 (1 = 구일 때와 같음)",
        min: 1,
        max: 5,
        step: 0.1,
      },
    ],
  },
  {
    title: "따라가는 빠르기",
    section: "motion",
    fields: [
      {
        key: "ease",
        label: "흐름 · 빛 · 질감",
        hint: "상황이 바뀔 때 (클수록 빠릿함)",
        min: 0.5,
        max: 20,
        step: 0.1,
      },
      {
        key: "scaleEase",
        label: "크기",
        hint: "상황이 바뀔 때 (클수록 빠릿함)",
        min: 1,
        max: 30,
        step: 0.5,
      },
    ],
  },
];
