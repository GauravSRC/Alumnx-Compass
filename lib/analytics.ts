import type { Chat } from "./agent/state";
import { categories, ratings } from "./agent/state";
import { totals } from "./ai/usage";
function counts(values: string[], keys: string[]) {
  return keys.map((label) => ({
    label,
    count: values.filter((x) => x === label).length,
  }));
}
export function insights(
  chats: Chat[],
  from = "",
  through = "",
  operator = false,
) {
  const rows = chats
    .map((c) => ({
      ...c,
      turns: c.turns.filter(
        (t) =>
          (!from || t.at.slice(0, 10) >= from) &&
          (!through || t.at.slice(0, 10) <= through),
      ),
    }))
    .filter((c) => c.turns.length);
  const all = rows.flatMap((c) => c.turns),
    eligible = all.filter((t) => !t.error);
  const messages = all.filter((t) => t.kind === "chat"),
    evaluated = messages.flatMap((t) => (t.tone ? [t.tone] : []));
  const human = eligible.flatMap((t) => (t.rating ? [t.rating] : []));
  const usage = all.flatMap((t) => t.usage),
    steps = all.flatMap((t) => t.steps);
  const gaps = all.flatMap((t) =>
    t.answer && ["insufficient_evidence", "partial"].includes(t.answer.type)
      ? [t.category + " · " + t.answer.hash.slice(0, 10)]
      : [],
  );
  return {
    summary: totals(usage),
    turns: all.length,
    conversations: rows.length,
    completed: eligible.length,
    failures: all.length - eligible.length,
    questions: messages.length,
    categories: counts(
      messages.map((t) => t.category),
      [...categories],
    ),
    human: counts(human, [...ratings]),
    ratings: human.length,
    tone: counts(
      evaluated.map((t) => t.tone),
      ["Positive", "Neutral", "Negative"],
    ),
    evaluations: evaluated.length,
    uncertain: evaluated.filter((t) => t.uncertain).length,
    gaps: counts(gaps, [...new Set(gaps)]),
    timeouts: usage.filter((e) => e.status === "timeout").length,
    providerFailures: usage.filter((e) => e.status !== "ok").length,
    stages: [...new Set(steps.map((s) => s.name))].map((name) => {
      const events = steps.filter((s) => s.name === name);
      return {
        name,
        count: events.length,
        ms: Math.round(events.reduce((a, s) => a + s.ms, 0) / events.length),
        ...totals(usage.filter((e) => e.stage === name)),
      };
    }),
    detail: operator
      ? []
      : rows.map((c) => ({
          id: c.id,
          title: c.title,
          count: c.turns.length,
          ...totals(c.turns.flatMap((t) => t.usage)),
        })),
  };
}
export type Insights = ReturnType<typeof insights>;
