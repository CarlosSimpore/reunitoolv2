export type DemoTaskStatus = "todo" | "progress" | "done";
export interface DemoTask {
  id: string;
  title: string;
  owner: string;
  due: string;
  status: DemoTaskStatus;
}
export interface DemoHistory {
  title: string;
  detail: string;
}
export interface DemoSession {
  draftText: string;
  savedText: string;
  version: number;
  validated: boolean;
  error: string | null;
  tasks: DemoTask[];
  history: DemoHistory[];
}
export const DEMO_INITIAL_TEXT =
  "Le secrétariat transmettra la note de cadrage aux directions avant le 28 octobre, après collecte de leurs contributions.";
export const DEMO_AMENDED_TEXT =
  "Le secrétariat transmettra la note de cadrage aux directions avant le 28 octobre. Les contributions seront consolidées et relues par la direction des études avant transmission.";
export const DEMO_OWNERS = [
  "Secrétariat général",
  "Direction des études",
  "Coordination des projets",
];
export function createDemoSession(): DemoSession {
  return {
    draftText: DEMO_INITIAL_TEXT,
    savedText: DEMO_INITIAL_TEXT,
    version: 1,
    validated: false,
    error: null,
    tasks: [
      {
        id: "note",
        title: "Transmettre la note de cadrage",
        owner: DEMO_OWNERS[0],
        due: "2026-10-28",
        status: "todo",
      },
      {
        id: "contributions",
        title: "Consolider les contributions",
        owner: DEMO_OWNERS[1],
        due: "2026-10-26",
        status: "progress",
      },
    ],
    history: [
      {
        title: "Projet de compte rendu préparé",
        detail: "Version 1 · À relire",
      },
    ],
  };
}
type DemoAction =
  | { type: "edit"; text: string }
  | { type: "save" }
  | { type: "validate" }
  | {
      type: "task";
      id: string;
      update: Partial<Pick<DemoTask, "owner" | "due" | "status">>;
    }
  | { type: "reset" };
export function demoSessionReducer(
  state: DemoSession,
  action: DemoAction,
): DemoSession {
  if (action.type === "reset") return createDemoSession();
  if (action.type === "edit")
    return state.validated
      ? state
      : { ...state, draftText: action.text, error: null };
  if (action.type === "save") {
    if (state.validated) return state;
    if (!state.draftText.trim())
      return { ...state, error: "Le compte rendu ne peut pas être vide." };
    if (state.draftText === state.savedText) return { ...state, error: null };
    return {
      ...state,
      savedText: state.draftText,
      version: state.version + 1,
      error: null,
      history: [
        ...state.history,
        {
          title: "Amendement enregistré",
          detail: `Version ${state.version + 1} · Texte relu et précisé`,
        },
      ],
    };
  }
  if (action.type === "validate") {
    if (state.validated) return state;
    if (state.draftText !== state.savedText)
      return {
        ...state,
        error: "Enregistrez vos modifications avant de valider.",
      };
    return {
      ...state,
      validated: true,
      error: null,
      history: [
        ...state.history,
        {
          title: "Version de référence validée",
          detail: `Version ${state.version} · Validation humaine dans cet exemple`,
        },
      ],
    };
  }
  if (action.type === "task") {
    const task = state.tasks.find((item) => item.id === action.id);
    if (!task) return state;
    const changed = Object.entries(action.update).some(
      ([key, value]) => task[key as keyof DemoTask] !== value,
    );
    if (!changed) return state;
    return {
      ...state,
      tasks: state.tasks.map((item) =>
        item.id === action.id ? { ...item, ...action.update } : item,
      ),
      history: [
        ...state.history,
        { title: "Suivi d’une action mis à jour", detail: task.title },
      ],
    };
  }
  return state;
}
