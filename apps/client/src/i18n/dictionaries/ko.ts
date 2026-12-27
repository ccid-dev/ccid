/**
 * 화면 고정 문구 (한국어). 키를 추가하면 en.ts 에도 같은 키가 필요합니다.
 * 제목(헤딩)은 한국어 화면에서도 영어로 둡니다.
 */
export const ko = {
  meta: {
    description:
      "컴퓨테이셔널 디자인과 생성형 AI를 바탕으로 사용자 경험을 연구하고 디자인하는 인간 중심의 디자인 센터입니다.",
  },
  nav: {
    about: "About",
    research: "Research",
    projects: "Projects",
    people: "People",
    lab: "Lab",
  },
  footer: {
    people: "People",
    research: "Research",
    /** People 페이지의 그룹으로 이동하는 링크 */
    peopleLinks: {
      director: "Director",
      advisory_board: "Advisors",
      researcher: "Researchers",
      alumni: "Alumni",
    },
  },
  language: {
    switchLabel: "Switch to English",
  },
  common: {
    loading: "불러오는 중…",
    skipToContent: "본문으로 건너뛰기",
    openMenu: "메뉴 열기",
    closeMenu: "메뉴 닫기",
  },
  /** 에이전트 구 대화 창 (components/agent-blob — mode="agent" 일 때) */
  agent: {
    open: "보이스 에이전트 열기",
    hover: "클릭하여 물어보세요",
    title: "cciD 에이전트",
    close: "닫기",
    talk: "말하기",
    send: "보내기",
    placeholder: "질문을 입력하세요",
    thinking: "생각하는 중",
    ended: "대화를 마쳤어요",
    suggestions: "추천 질문",
    /** 팀에 보낼 메시지 미리보기 */
    to: "cciD 팀에게",
    yes: "네, 보내 주세요",
    sentTo: "cciD 팀에 보냈어요",
    mailApp: "메일 앱에서 보내기",
    /** 메일 앱으로 보낼 때 제목 */
    subject: "cciD 문의",
    mic: "목소리로 이야기하기",
    micOff: "마이크 끄기",
    /** 마이크를 켜기 전 안내 (브라우저 허용 창보다 먼저 보임) */
    askTitle: "목소리로 이야기할까요?",
    askBody:
      "마이크가 켜져 있는 동안 말소리만 골라 글자로 받아 적어요.\n녹음은 저장하지 않고, 언제든 끌 수 있어요.",
    askNote: "받아 적기와 목소리는 ElevenLabs, 대답은 OpenAI가 만들어요.",
    askAllow: "마이크 켜기",
    askDecline: "아니요, 글로 할게요",
    askHint: "다음에 브라우저가 마이크 허용을 한 번 더 물어봐요.",
    starting: "마이크를 켜는 중",
    listening: "듣고 있어요",
    speaking: "말을 걸면 멈춰요",
    notices: {
      micBlocked:
        "마이크가 막혀 있어요. 주소창의 자물쇠 아이콘에서 허용하거나, 글로 물어봐 주세요.",
      noVoice: "이 브라우저에서는 말로 할 수 없어요. 글로 물어봐 주세요.",
      voiceFailed: "음성을 불러오지 못했어요. 글로 물어봐 주세요.",
      quiet: "한동안 조용해서 마이크를 껐어요.",
    },
  },
  home: {
    research: "Research",
    projects: "Projects",
    viewAll: "전체 보기",
    partners: "Partners",
    /** 첫 화면 아래 스크롤 안내 버튼 (스크린리더용) */
    scrollHint: "아래로 스크롤",
    /** 넓은 화면 오른쪽 섹션 인디케이터 (스크린리더용) */
    sections: "섹션 이동",
  },
  about: {
    title: "About",
    lead: "cciD는 사용자 리서치, 생성형 AI, 인터랙션 디자인을 하나의 과정으로 잇습니다. 기술이 제품과 브랜드 안에서 어떤 경험이 되어야 하는지 정의하고, 그 경험을 직접 구현합니다.",
    body: "cciD는 지금, 여기에서 출발해 가능한 미래들을 넓게 그려 보고, 그중 바람직한 미래를 고릅니다. 그리고 그 미래에서 거꾸로 길을 찾아 오늘 만들 수 있는 프로토타입으로 옮깁니다. 리서치와 전략, 시스템과 프로토타입을 하나의 흐름으로 이어 미래를 직접 만들어 갑니다. cciD는 CMU의 Computational Design Thinking과 MIT의 Demo or Die 정신을 하나로 잇습니다.",
    /** About 오른쪽 그림(퓨처스 콘 애니메이션): 화면 읽기용 설명 · 누르면 처음부터 다시(커서 글자, 영어 UI) */
    futuresCone: {
      label:
        "퓨처스 콘: 지금에서 그때로 열리는 가능한·개연성 있는·개연적·바람직한 미래와, 바람직한 미래에서 프로토타입으로 거꾸로 오는 백캐스팅",
      replay: "Replay",
    },
    capabilitiesTitle: "What we do",
    capabilities: [
      {
        name: "Design Strategy",
        description:
          "변화하는 사용자 요구와 기술의 흐름, 시스템의 전환을 내다보는 전략 프레임워크를 만듭니다. 리서치와 미래를 시험하는 프로토타입, AI 기반 인사이트를 엮어 사람의 경험과 신기술, 비즈니스가 만나는 지점에서 혁신을 이끕니다.",
      },
      {
        name: "Human-centered Design",
        description:
          "사람의 필요와 행동, 윤리에서 출발합니다. 사용자 조사와 행동 관찰, AI와 데이터 인사이트를 함께 써서 디지털과 물리적 환경 모두에서 쓰기 쉽고, 잘 반응하고, 몰입할 수 있는 경험을 설계합니다.",
      },
      {
        name: "Experience Design",
        description:
          "디지털 경험은 기술 혁신만으로 완성되지 않습니다. 인지과학과 행동 심리, 데이터 모델링을 바탕으로 상황에 맞는 인터랙션을 설계해, 제품을 쓰는 경험부터 브랜드를 만나는 모든 접점의 고객 경험까지 하나의 여정으로 자연스럽게 잇습니다.",
      },
      {
        name: "Interaction Design",
        description:
          "사람과 기술이 주고받는 동작과 반응, 피드백을 설계합니다. 특히 감정이 오가는 감성 인터랙션에 집중해, 화면 속 디지털 제품을 넘어 로봇과 서비스까지 사람이 교감할 수 있는 상호작용을 만듭니다.",
      },
      {
        name: "Agentic Design",
        description:
          "스스로 판단하고 실행하는 AI 에이전트와 사람이 함께 일하는 경험을 설계합니다. AI 기반 디자인 파이프라인과 조직 안에 내재화된 사용자 도구, 챗봇 · 음성 비서 같은 대화형 에이전트까지, 실제 업무에서 작동하는 AI 경험을 만듭니다.",
      },
      {
        name: "AR/VR/XR Design",
        description:
          "증강 · 가상 · 확장 현실에서 공간과 존재감, 상호작용을 새로 설계합니다. 몰입형 UI와 제스처 인터랙션, 3D 공간 인터페이스로 사람 중심의 공간 경험을 실험합니다.",
      },
      {
        name: "Data Visualization",
        description:
          "복잡한 데이터를 한눈에 이해되는 인터랙티브한 이야기로 바꿉니다. 시각화 기법과 AI 기반 데이터 해석을 함께 써서 더 나은 판단과 이해를 돕습니다.",
      },
      {
        name: "Interface Design",
        description:
          "사용자가 직접 보고 만지는 인터페이스를 디자인합니다. 사용성과 아름다움의 균형 위에 실시간 데이터와 개인화를 더해, 상황에 따라 유연하게 반응하는 화면을 만듭니다.",
      },
      {
        name: "Prototyping",
        description:
          "프로토타입은 cciD 디자인 과정의 중심입니다. 빠른 디지털 시뮬레이션부터 실제로 동작하는 완성도 높은 모델까지 만들어 개념을 검증하고, 인터랙션을 시험하고, 미래의 경험을 미리 보여 줍니다.",
      },
    ],
  },
  join: {
    eyebrow: "Recruitment",
    title: "새로운 관점을 기다립니다.",
    description:
      "cciD와 함께 새로운 가능성을 탐구하고 만들어갈 분들을 기다립니다.",
    cta: "참여 및 채용 안내",
    closedTitle: "지금은 모집 기간이 아닙니다",
  },
  research: {
    title: "Research",
    description: "분야마다 던지는 질문과 그 질문을 따라간 연구를 소개합니다.",
    keywords: "Focus areas",
    projects: "Projects",
    images: "Images",
    prevImage: "이전 이미지",
    nextImage: "다음 이미지",
    others: "More research",
    more: "자세히 보기",
  },
  projects: {
    title: "Projects",
    description: "기업 · 기관과 함께한 프로젝트를 연도별로 모았습니다.",
    all: "전체",
    filterLabel: "리서치 분야로 보기",
  },
  project: {
    year: "기간",
    title: "프로젝트",
    client: "협력 기관",
    themes: "리서치 분야",
    nda: "NDA",
    empty: "아직 공개된 프로젝트가 없습니다.",
    open: "자세히",
    close: "닫기",
    prev: "이전 프로젝트",
    next: "다음 프로젝트",
    /** 프로젝트 모달: 리서치 카드 위 제목 · 카드 안 버튼 */
    research: "Related research",
    researchMore: "리서치 자세히 보기",
    ndaNote: "NDA 프로젝트라 기본 정보만 공개합니다.",
  },
  people: {
    title: "People",
    profile: "약력 전체 보기",
    categories: {
      director: "Director",
      advisory_board: "Advisors & Mentors",
      mentor: "Professional Mentors",
      former_advisor: "Former Advisors & Mentors",
      researcher: "Student Researchers",
      intern: "Research Interns",
      alumni: "Alumni",
    },
  },
  lab: {
    title: "Lab",
    eyebrow: "Coming soon",
    lead: "새로운 cciD만의 다양한 이야기들이 곧 공개됩니다.",
    description:
      "연구실에서 만들고 있는 프로토타입, 도구, 작은 실험들을 한곳에 모으고 있습니다. 곧 공개됩니다.",
    research: "리서치 보기",
  },
  /** 내부용 진행 현황 (/work) */
  work: {
    title: "Work",
    description:
      "프로젝트마다 일정과 PM, TF를 보여 줍니다. 진행률은 시작일과 종료일로 계산합니다.",
    updated: "시트 마지막 수정",
    groups: {
      active: "In progress",
      contact: "In contact",
      upcoming: "Upcoming",
      planning: "Planning",
      done: "Completed",
    },
    today: "오늘",
    daysLeft: "일 남음",
    startsIn: "일 후 시작",
    noEnd: "종료일 미정",
    plannedStart: "시작 예정",
    noPeriod: "기간 미정",
    ended: "종료",
    week: "{n}주차",
    weeks: "{n}주",
    pm: "PM",
    tf: "TF",
    lead: "리드",
    undecided: "미정",
    otherCategory: "기타",
    deadline: "데드라인 {date}",
    monthEnd: "{month} 말",
    edit: {
      addTo: "{project} {role} 추가",
      addTitle: "{role} 추가",
      search: "이름 검색",
      noMatch: "목록에 없는 이름입니다. 새로 넣을 수 있습니다.",
      already: "이미 있는 사람: {name}",
      note: "소속이나 학년 (선택)",
      addNew: "{name} 추가",
      remove: "프로젝트에서 빼기",
      removed: "뺀 사람: {name}",
      undo: "되돌리기",
      saving: "저장 중…",
      failed: "저장하지 못했습니다. 잠시 후 다시 해 주세요.",
      invalid: "저장할 수 없는 내용입니다. 이름과 날짜를 확인해 주세요.",
      busy: "너무 자주 고쳤습니다. 10분 뒤에 다시 해 주세요.",
      newLabel: "New, 새 프로젝트",
      newProject: "새 프로젝트",
      newProjectHint:
        "이름만 있어도 됩니다. 나머지는 나중에 시트에서 채우세요.",
      name: "이름",
      category: "구분",
      noCategory: "정하지 않음",
      newCategory: "새 구분 쓰기",
      newCategoryName: "새 구분 이름",
      partner: "협력기관이나 팀",
      start: "시작일",
      end: "종료일",
      deadline: "데드라인",
      periodError: "종료일이 시작일보다 빠릅니다.",
      add: "추가",
      cancel: "취소",
    },
    empty: "표시할 프로젝트가 없습니다.",
    notConnected: "시트가 연결되지 않았습니다.",
    failed: "시트를 불러오지 못했습니다. 잠시 후 새로 고침해 주세요.",
    lock: {
      description: "연구실 내부용 페이지입니다. 비밀번호를 입력해 주세요.",
      label: "비밀번호",
      submit: "열기",
      wrong: "비밀번호가 맞지 않습니다. 다시 입력해 주세요.",
      busy: "시도가 너무 많습니다. 10분 뒤에 다시 입력해 주세요.",
      notReady:
        "비밀번호가 아직 설정되지 않아 열 수 없습니다. 사이트 관리자에게 알려 주세요.",
      failed: "확인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    },
  },
  notFound: {
    title: "페이지를 찾을 수 없습니다",
    description: "주소가 바뀌었거나 삭제된 페이지일 수 있습니다.",
    home: "홈으로",
  },
};

export type Dictionary = typeof ko;
