import jobs from "../../data/demo/jobs.json";
import { rank, requirements, empty, type Pref } from "../matching/rank";
import type { Profile } from "../resumes/profile";
import { reply, type Reply } from "./knowledge";
import { id, now } from "../common";
export const ratings = ["Happy", "Neutral", "Not happy"] as const;
export const tones = ["Positive", "Neutral", "Negative"] as const;
export type Turn = {
  id: string;
  at: string;
  question: string;
  answer: Reply;
  category: string;
  tone: (typeof tones)[number];
  uncertain: boolean;
  rating?: (typeof ratings)[number];
};
export type Result = {
  profile: Profile;
  remember: boolean;
  sample: boolean;
  pool: string;
  previous: string[];
  prefs: Pref;
  saved: string[];
  reason: string;
};
export type Chat = {
  id: string;
  turns: Turn[];
  result?: Result;
  title: string;
};
export type Workspace = { chats: Chat[]; current: string };
export const blank = (): Workspace => ({ chats: [], current: "" });
export const poolId = "Atlas 01";
export function candidates(raw = jobs) {
  const seen = new Set<string>();
  return raw.flatMap(({ id, ...j }, i) => {
    if (seen.has(id)) return [];
    seen.add(id);
    return [
      requirements({
        ...j,
        key: id,
        tool: "demo_source",
        position: i + 1,
        posted: "",
        expires: "",
        fetched: "",
      }),
    ];
  });
}
export const pool = candidates();
export const ordered = (r: Result) => rank(pool, r.profile.facts, r.prefs);
export function questionTurn(q: string, chat: Chat): Turn {
  const answer = reply(q, chat.turns.at(-1)?.answer.topic);
  const category =
    answer.kind === "unanswered"
      ? "Unsupported"
      : answer.kind === "conflict"
        ? "Schedule"
        : /compare|difference|versus/i.test(q)
          ? "Comparison"
          : /fee|cost|price|tuition/i.test(q)
            ? "Fees"
            : /interview|resume|career|job|placement|portfolio/i.test(q)
              ? "Careers"
              : /time|hours|cohort/i.test(q)
                ? "Schedule"
                : "Training";
  const negative =
    /frustrat|worried|unhelpful|disappointed|not helpful|confused/i.test(q);
  const positive = !negative && /thank|helpful|great|excellent/i.test(q);
  return {
    id: id(),
    at: now(),
    question: q,
    category,
    answer,
    tone: negative ? "Negative" : positive ? "Positive" : "Neutral",
    uncertain: !(negative || positive),
  };
}
export type Event =
  | { type: "ask"; turn: Turn }
  | { type: "rate"; id: string; value: (typeof ratings)[number] }
  | { type: "match"; profile: Profile; sample: boolean; remember: boolean }
  | { type: "preferences"; prefs: Pref }
  | { type: "save"; key: string }
  | { type: "select"; id: string }
  | { type: "delete" }
  | { type: "forget" }
  | { type: "reset" };
export function active(state: Workspace): Chat {
  return (
    state.chats.find((x) => x.id === state.current) || {
      id: "",
      turns: [],
      title: "New chat",
    }
  );
}
// The event payload supplies time, evidence and identifiers. Replaying a change needs no I/O.
export function reduce(state: Workspace, event: Event): Workspace {
  if (event.type === "reset") return blank();
  if (event.type === "select") return { ...state, current: event.id };
  const chat = { ...active(state) };
  const rest = state.chats.filter((t) => t.id !== chat.id);
  if (event.type === "delete")
    return { chats: rest, current: rest[0]?.id || "" };
  switch (event.type) {
    case "ask":
      if (!chat.id) chat.id = event.turn.id;
      if (!chat.turns.length) chat.title = event.turn.question.slice(0, 52);
      chat.turns = [...chat.turns, event.turn];
      break;
    case "match":
      if (!chat.id) {
        chat.id = event.profile.version;
        chat.title = "Job matches";
      }
      chat.result = {
        profile: event.profile,
        remember: event.remember,
        sample: event.sample,
        prefs: empty,
        saved: [],
        previous: [],
        reason: "",
        pool: poolId,
      };
      break;
    case "forget":
      delete chat.result;
      break;
    case "rate":
      chat.turns = chat.turns.map((t) =>
        t.id === event.id ? { ...t, rating: event.value } : t,
      );
      break;
    case "preferences": {
      const r = chat.result;
      if (r)
        chat.result = {
          ...r,
          previous: ordered(r).map((x) => x.job.key),
          prefs: event.prefs,
          reason: Object.entries(event.prefs)
            .filter(([k, v]) => r.prefs[k as keyof Pref] !== v)
            .map(([k, v]) => k + " → " + (v || "Any"))
            .join(", "),
        };
      break;
    }
    case "save": {
      const r = chat.result;
      if (r)
        chat.result = {
          ...r,
          saved: r.saved.includes(event.key)
            ? r.saved.filter((k) => k !== event.key)
            : [...r.saved, event.key],
        };
      break;
    }
  }
  return !chat.result && !chat.turns.length
    ? { chats: rest, current: rest[0]?.id || "" }
    : { current: chat.id, chats: [chat, ...rest] };
}
export function persistent(state: Workspace): Workspace {
  const chats = state.chats.flatMap(({ result, ...chat }) => {
    if (!result?.remember || result.pool !== poolId)
      return chat.turns.length ? [chat] : [];
    const profile = { ...result.profile, parts: [], original: [], changes: [] };
    return [{ ...chat, result: { ...result, profile } }];
  });
  return {
    chats,
    current: chats.some((c) => c.id === state.current) ? state.current : "",
  };
}
export function analysis(state: Workspace) {
  const turns = state.chats.flatMap((c) => c.turns);
  const values = (
    keys: readonly string[],
    field: "category" | "rating" | "tone",
  ) =>
    keys.map((label) => ({
      label,
      count: turns.filter((t) => t[field] === label).length,
    }));
  return {
    questions: turns.length,
    ratings: turns.filter((t) => t.rating).length,
    unknown: turns.filter((t) => t.uncertain).length,
    human: values(ratings, "rating"),
    tone: values(tones, "tone"),
    categories: values([...new Set(turns.map((t) => t.category))], "category"),
    gaps: turns.filter((t) => ["partial", "unanswered"].includes(t.answer.kind))
      .length,
  };
}
