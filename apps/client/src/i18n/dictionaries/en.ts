import type { Dictionary } from "./ko";

/** 화면 고정 문구 (영어). ko.ts 와 같은 키를 가져야 합니다. */
export const en: Dictionary = {
  meta: {
    description:
      "cciD is a human-centered design center that researches and designs user experiences through computational design and generative AI.",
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
    switchLabel: "한국어로 전환",
  },
  common: {
    loading: "Loading…",
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
  },
  /** 에이전트 구 대화 창 (components/agent-blob — mode="agent" 일 때) */
  agent: {
    open: "Open voice agent",
    hover: "Click to ask",
    title: "cciD Agent",
    close: "Close",
    talk: "Talk",
    send: "Send",
    placeholder: "Type a question",
    thinking: "Thinking",
    ended: "This conversation has ended",
    suggestions: "Suggested questions",
    to: "To the cciD team",
    yes: "Yes, send it",
    sentTo: "Sent to the cciD team",
    mailApp: "Send from my mail app",
    subject: "cciD enquiry",
    mic: "Talk with your voice",
    micOff: "Turn off the mic",
    askTitle: "Talk with your voice?",
    askBody:
      "While the mic is on, only speech is picked up and turned into text.\nNothing is recorded or kept, and you can turn it off anytime.",
    askNote: "Transcription and voice by ElevenLabs, answers by OpenAI.",
    askAllow: "Turn on the mic",
    askDecline: "No, I’ll type",
    askHint: "Your browser will ask for mic access next.",
    starting: "Turning on the mic",
    listening: "Listening",
    speaking: "Talk to cut in",
    notices: {
      micBlocked:
        "The mic is blocked. Allow it from the lock icon in the address bar, or type your question.",
      noVoice: "Talking isn’t available in this browser. Please type.",
      voiceFailed: "Voice couldn’t load. Please type.",
      quiet: "It went quiet, so I turned the mic off.",
    },
  },
  home: {
    research: "Research",
    projects: "Projects",
    viewAll: "View all",
    partners: "Partners",
    /** 첫 화면 아래 스크롤 안내 버튼 (스크린리더용) */
    scrollHint: "Scroll down",
    /** 넓은 화면 오른쪽 섹션 인디케이터 (스크린리더용) */
    sections: "Sections",
  },
  about: {
    title: "About",
    lead: "cciD brings user research, generative AI, and interaction design into a single process. We define the experience technology should create within products and brands, then build it ourselves.",
    body: "Starting here and now, cciD maps a wide range of possible futures and chooses the preferable one. We then work backward from that future to a prototype we can build today. By connecting research, strategy, systems, and prototypes into a single flow, we shape the future ourselves. cciD brings together Carnegie Mellon’s Computational Design Thinking and the Demo or Die spirit of MIT.",
    futuresCone: {
      label:
        "Futures cone: possible, plausible, probable and preferable futures opening from now to then, and backcasting from a preferable future to a prototype",
      replay: "Replay",
    },
    capabilitiesTitle: "What we do",
    capabilities: [
      {
        name: "Design Strategy",
        description:
          "We develop strategic frameworks that anticipate future user needs, technological shifts, and systemic transformations. By integrating research, speculative prototyping, and AI-driven foresight, we shape design methodologies that drive innovation at the intersection of human experience, emerging technology, and business impact.",
      },
      {
        name: "Human-centered Design",
        description:
          "Our work is rooted in designing for human needs, behaviors, and ethics. We explore user-centered and systemic approaches to crafting digital and physical interactions, leveraging AI and data insights to enhance accessibility, adaptability, and engagement in emerging technologies.",
      },
      {
        name: "Experience Design",
        description:
          "We design multi-sensory, context-aware experiences that foster meaningful engagement. Through the lens of cognitive science, behavioral insights, and interaction modeling, we connect product experience and customer experience into one seamless journey across every touchpoint.",
      },
      {
        name: "Interaction Design",
        description:
          "We define how people and technology interact through behaviors, real-time responses, and feedback. With a focus on emotional interaction, we reach beyond screen-based products to robots and services, creating interactions people can genuinely connect with.",
      },
      {
        name: "Agentic Design",
        description:
          "We design how people work alongside AI agents that reason and act on their own. From AI-powered design pipelines and in-house tools built into an organization's workflow to conversational agents such as chatbots and voice assistants, we create AI experiences that work in real practice.",
      },
      {
        name: "AR/VR/XR Design",
        description:
          "Extended reality is reshaping perception, presence, and interaction. We design spatial computing experiences that redefine engagement in digital and hybrid spaces, experimenting with immersive storytelling, real-time interaction, and human-centered spatial interfaces.",
      },
      {
        name: "Data Visualization",
        description:
          "We transform complex data into interactive, insightful, and visually compelling narratives. Our research explores new techniques in computational visualization, dynamic storytelling, and AI-assisted data interpretation to enhance decision-making and user comprehension.",
      },
      {
        name: "Interface Design",
        description:
          "We craft the tangible layer of interaction, designing interfaces that balance usability, aesthetics, and adaptive intelligence. Our work integrates real-time data, responsive systems, and AI-driven personalization to create fluid, dynamic user interfaces.",
      },
      {
        name: "Prototyping",
        description:
          "Prototyping is central to our iterative design process. From rapid digital simulations to high-fidelity functional models, we develop experimental prototypes that validate concepts, test interactions, and explore speculative futures in human-computer interaction.",
      },
    ],
  },
  join: {
    eyebrow: "Recruitment",
    title: "We’re curious about your perspective.",
    description:
      "Explore information about internships and opportunities at cciD.",
    cta: "Opportunities at cciD",
    closedTitle: "We’re not recruiting right now",
  },
  research: {
    title: "Research",
    description:
      "The questions each research area asks, and the work that follows them.",
    keywords: "Focus areas",
    projects: "Projects",
    images: "Images",
    prevImage: "Previous image",
    nextImage: "Next image",
    others: "More research",
    more: "Learn more",
  },
  projects: {
    title: "Projects",
    description:
      "Projects with industry and public partners, collected by year.",
    all: "All",
    filterLabel: "Filter by research area",
  },
  project: {
    year: "Year",
    title: "Project",
    client: "Organization",
    themes: "Research",
    nda: "NDA",
    empty: "No published projects yet.",
    open: "Details",
    close: "Close",
    prev: "Previous project",
    next: "Next project",
    research: "Related research",
    researchMore: "Explore research",
    ndaNote: "This project is under NDA, so only basic details are shown.",
  },
  people: {
    title: "People",
    profile: "Read full bio",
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
    lead: "New stories from cciD will be available soon.",
    description:
      "We’re gathering the prototypes, tools, and small experiments in progress at the lab. Opening soon.",
    research: "Explore research",
  },
  work: {
    title: "Work",
    description:
      "The schedule, PM and task force of each project. Progress is calculated from the start and end dates.",
    updated: "Sheet last edited",
    groups: {
      active: "In progress",
      contact: "In contact",
      upcoming: "Upcoming",
      planning: "Planning",
      done: "Completed",
    },
    today: "Today",
    daysLeft: " days left",
    startsIn: " days to start",
    noEnd: "No end date",
    plannedStart: "Planned start",
    noPeriod: "No dates yet",
    ended: "Ended",
    week: "W{n}",
    weeks: "{n} weeks",
    pm: "PM",
    tf: "TF",
    lead: "Lead",
    undecided: "To be decided",
    otherCategory: "Other",
    deadline: "Deadline {date}",
    monthEnd: "end of {month}",
    edit: {
      addTo: "Add {role} to {project}",
      addTitle: "Add {role}",
      search: "Search names",
      noMatch: "Not on the list yet. You can add this name.",
      already: "Already on this project: {name}",
      note: "Affiliation or year (optional)",
      addNew: "Add {name}",
      remove: "Remove from project",
      removed: "Removed {name}",
      undo: "Undo",
      saving: "Saving…",
      failed: "Could not save. Try again in a moment.",
      invalid: "This can’t be saved. Check the name and dates.",
      busy: "Too many edits. Try again in 10 minutes.",
      newLabel: "New project",
      newProject: "New project",
      newProjectHint:
        "Only a name is needed. Fill in the rest later in the sheet.",
      name: "Name",
      category: "Category",
      noCategory: "Not decided",
      newCategory: "Write a new category",
      newCategoryName: "New category name",
      partner: "Partner or team",
      start: "Start date",
      end: "End date",
      deadline: "Deadline",
      periodError: "The end date is before the start date.",
      add: "Add",
      cancel: "Cancel",
    },
    empty: "There are no projects to show.",
    notConnected: "The sheet is not connected.",
    failed: "Could not load the sheet. Please refresh in a moment.",
    lock: {
      description:
        "This page is for lab members. Please enter the password to continue.",
      label: "Password",
      submit: "Open",
      wrong: "That password is not correct. Please try again.",
      busy: "Too many attempts. Please try again in 10 minutes.",
      notReady:
        "The password has not been set, so this page cannot be opened. Please tell the site administrator.",
      failed: "Could not check the password. Please try again in a moment.",
    },
  },
  notFound: {
    title: "Page not found",
    description: "The page may have moved or no longer exists.",
    home: "Back to home",
  },
};
