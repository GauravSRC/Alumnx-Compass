import { useState, type ReactNode, useRef, useEffect } from "react";
import {
  X,
  Bookmark,
  ExternalLink,
  Check,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { ratings, type Chat, type Turn, type Action } from "@/lib/agent/state";
import { rank, clarify, empty, type Pref } from "@/lib/matching/rank";
import type { Profile } from "@/lib/resumes/profile";
import { totals } from "@/lib/ai/usage";
import type { Insights } from "@/lib/analytics";
export type Act = (data: Omit<Action, "conversation" | "key">) => void;
export const dollars = (n: number) => "$" + (n / 1e9).toFixed(7);
export function Drawer({
  children,
  title,
  close,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Receipt({ turn: t, chat }: { turn: Turn; chat: Chat }) {
  const all = totals(chat.turns.flatMap((x) => x.usage)),
    one = totals(t.usage);
  return (
    <>
      {t.answer && (
        <>
          <h3>Answer · {t.answer.type.replaceAll("_", " ")}</h3>
          {t.answer.claims.map((c, i) => (
            <article key={i}>
              <small>
                {c.ns === "guide"
                  ? "Participant guide · summary"
                  : c.ns === "primary"
                    ? "Program overview"
                    : "About"}{" "}
                · {c.id}
              </small>
              <h3>{c.heading}</h3>
              <p className="exact">{c.quote}</p>
              <small>
                Section characters {c.start}–{c.end}
              </small>
              <a className="link" href={c.url} target="_blank" rel="noreferrer">
                Registered source <ExternalLink />
              </a>
            </article>
          ))}
          <small>
            Snapshot {t.answer.hash.slice(0, 14)} · {t.answer.trace.length}{" "}
            retrieved sections
          </small>
        </>
      )}
      {t.tone && (
        <article>
          <h3>Conversation tone through your message</h3>
          {t.tone.tone}
          {t.tone.uncertain ? " · uncertain" : ""}
          <p>{t.tone.evidence}</p>
          <small>{t.tone.model} · separate from your rating</small>
        </article>
      )}
      <h3>Usage receipt</h3>
      <p>
        This turn · {one.tokens} tokens · {dollars(one.nanoUSD)} ·{" "}
        {one.attempts} attempts
      </p>
      <p>
        Conversation · {all.tokens} tokens · {dollars(all.nanoUSD)} known ·{" "}
        {all.unknown} unpriced
      </p>
      {t.steps.map((s, i) => (
        <article key={i}>
          <b>
            {s.name.replaceAll("_", " ")} · {s.ms} ms{" "}
            {s.error && "· interrupted"}
          </b>
          {t.usage
            .filter((x) => x.stage === s.name)
            .map((e) => (
              <p key={e.attempt}>
                {e.model} · attempt {e.attempt} · {e.status} · {e.ms} ms
                <br />
                Input {e.input ?? "?"} including {e.cached} cached · output{" "}
                {e.output ?? "?"} · thinking {e.thinking} · total{" "}
                {e.total ?? "?"}
                <br />
                {e.nanoUSD === null
                  ? "Partial usage or price unknown"
                  : dollars(e.nanoUSD)}{" "}
                · {e.pricing}
              </p>
            ))}
        </article>
      ))}
      <small>
        Standard Gemini text list estimate before credits. Excludes Jobs,
        hosting, network and storage. Local work adds no provider tokens.
      </small>
    </>
  );
}
export function Review({ profile: p, act }: { profile: Profile; act: Act }) {
  const [remove, setRemove] = useState<string[]>([]),
    [add, setAdd] = useState("");
  return (
    <article>
      <h3>
        <Check /> Review resume evidence
      </h3>
      <small>
        Uncheck incorrect facts. Only keep details you want considered.
      </small>
      {p.facts.map((f) => (
        <label className="fact" key={f.id}>
          <input
            type="checkbox"
            checked={!remove.includes(f.id)}
            onChange={(e) =>
              setRemove(
                e.target.checked
                  ? remove.filter((x) => x !== f.id)
                  : [...remove, f.id],
              )
            }
          />
          <span>
            <b>{f.value}</b> · {f.kind} · {f.strength}{" "}
            {f.uncertain && "· check suggestion"}
            <small>
              {f.label} [{f.start}–{f.end}] · {f.quote}
            </small>
          </span>
        </label>
      ))}
      <input
        placeholder="Add a missing skill"
        aria-label="Add a missing skill"
        maxLength={60}
        value={add}
        onChange={(e) => setAdd(e.target.value)}
      />
      <div className="actions">
        {remove.length || add ? (
          <button
            className="primary"
            onClick={() => act({ kind: "correct", text: add, remove })}
          >
            Apply corrections
          </button>
        ) : (
          <button className="primary" onClick={() => act({ kind: "search" })}>
            Find matches <ArrowUpRight />
          </button>
        )}
        <small>
          Searching shares professional facts with Alumnx Jobs in live mode.
        </small>
      </div>
    </article>
  );
}
export function Preferences({ chat, act }: { chat: Chat; act: Act }) {
  const [value, set] = useState(chat.prefs);
  return (
    <>
      <h3>What I remember</h3>
      <p>
        These choices apply to this conversation. Changing them reorders the
        same retrieved pool locally.
      </p>
      <label>
        Work mode
        <select
          value={value.mode}
          onChange={(e) =>
            set({ ...value, mode: e.target.value as Pref["mode"] })
          }
        >
          {["Any", "Remote", "Onsite", "Hybrid"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {(["role", "location", "availability"] as const).map((k) => (
        <label key={k}>
          {k[0].toUpperCase() + k.slice(1)}
          <input
            value={value[k]}
            maxLength={60}
            onChange={(e) => set({ ...value, [k]: e.target.value })}
          />
        </label>
      ))}
      <div className="actions">
        <button
          className="primary"
          onClick={() => act({ kind: "preferences", pref: value })}
        >
          Save preferences
        </button>
        <button onClick={() => act({ kind: "preferences", pref: empty })}>
          Reset
        </button>
      </div>
      {chat.changes
        .slice(-4)
        .reverse()
        .map((x) => (
          <p key={x.message}>
            <small>
              Confirmed {new Date(x.at).toLocaleString()} ·{" "}
              {chat.turns.find((t) => t.id === x.message)?.user}
            </small>
          </p>
        ))}
    </>
  );
}
export function Matches({
  chat: c,
  act,
  savedOnly = false,
}: {
  chat: Chat;
  act: Act;
  savedOnly?: boolean;
}) {
  const [skip, setSkip] = useState(false);
  const search = c.search,
    facts = c.profile?.facts || [];
  if (!search) return <p>No retrieved jobs in this conversation.</p>;
  const rows = rank(search.pool, facts, c.prefs);
  return (
    <div className="matches">
      {!savedOnly && (
        <>
          <div className="actions">
            <button onClick={() => act({ kind: "search" })}>
              <RefreshCw /> Refresh jobs
            </button>
            <small>
              Fetched {new Date(search.at).toLocaleString()} · availability may
              change
            </small>
          </div>
          {search.changed && <p>Same retrieved pool · {search.changed}</p>}
          {!skip && clarify(search.pool, facts, c.prefs) && (
            <article>
              <b>Which work mode should I prioritize?</b>
              <div className="actions">
                {(["Remote", "Onsite", "Hybrid"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() =>
                      act({ kind: "preferences", pref: { ...c.prefs, mode } })
                    }
                  >
                    {mode}
                  </button>
                ))}
                <button onClick={() => setSkip(true)}>Skip</button>
              </div>
            </article>
          )}
        </>
      )}
      {rows.map(
        ({ job: j, fit, group, matrix, constraints, components }, i) => {
          const saved = c.saved.includes(j.key),
            prev = search.previous.indexOf(j.key);
          if (savedOnly && !saved) return null;
          return (
            <article key={j.key} className="job">
              <div className="spread">
                <small className={"tier tier" + group}>
                  {
                    [
                      "Stronger evidence",
                      "Needs clarification",
                      "Preference conflict",
                    ][group]
                  }
                </small>
                <button
                  aria-label={saved ? "Unsave job" : "Save job"}
                  aria-pressed={saved}
                  onClick={() =>
                    act({ kind: "save", target: j.key, saved: !saved })
                  }
                >
                  <Bookmark fill={saved ? "currentColor" : "none"} />
                </button>
              </div>
              <h3>
                #{i + 1} {j.title}
              </h3>
              <p>
                {j.company || "Company unspecified"} ·{" "}
                {j.location || "Location unknown"} · {j.work || "Mode unknown"}
              </p>
              {prev >= 0 && (
                <p>
                  Previous rank #{prev + 1} · {search.changed}
                </p>
              )}
              <small>
                Original #{j.position} · {Math.round(fit.coverage * 100)}%
                evidence coverage
              </small>
              <details>
                <summary>Why this match?</summary>
                {constraints.map((x, i) => (
                  <p key={i}>
                    {x.field} · {x.result}
                    <small>{x.reason}</small>
                  </p>
                ))}
                {matrix.map((m, i) => (
                  <div className="clause" key={i}>
                    <b>
                      {m.name} · {m.status.replaceAll("_", " ")}
                    </b>
                    <small>
                      {m.preferred ? "Preferred" : "Required"} · {m.quote}
                    </small>
                    <p>
                      {m.span
                        ? m.span.label + " · " + m.span.quote
                        : "No supporting span found."}
                    </p>
                  </div>
                ))}
                {!matrix.length && (
                  <p>Listing lacks clear technical requirements.</p>
                )}
                <p>
                  Professional minimum · {j.yearClause || "unknown"}
                  <br />
                  Qualification ·{" "}
                  {matrix.find((m) => m.kind === "degree")?.quote || "unknown"}
                  <br />
                  Timing · {j.timing || "unknown"}
                </p>
                <p>
                  Relative match score ·{" "}
                  {fit.lower === null
                    ? "unknown"
                    : Math.round(fit.lower * 100) +
                      "–" +
                      Math.round((fit.upper ?? 0) * 100)}
                </p>
                <small>
                  Required 45, preferred 15, role 20, experience 10 and
                  preferences 10. Unknowns span zero to full weight.
                  Inapplicable weights drop out. This measures evidence, not
                  hiring likelihood.
                </small>
                {Object.entries(components).map(([k, v]) => (
                  <small key={k}>
                    {k} ·{" "}
                    {typeof v === "number" ? v.toFixed(2) : (v ?? "unknown")}
                  </small>
                ))}
                <p className="exact">{j.description}</p>
                <small>
                  {j.tool} · {j.posted || "Posting date unknown"} ·{" "}
                  {j.expires || "Expiry unknown"}
                </small>
              </details>
              {j.link ? (
                <a
                  className="link"
                  href={j.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open listing <ExternalLink />
                </a>
              ) : (
                <small>No verified listing link</small>
              )}
            </article>
          );
        },
      )}
    </div>
  );
}
export function Rating({ turn, act }: { turn: Turn; act: Act }) {
  return (
    <div className="actions rating">
      {ratings.map((r) => (
        <button
          key={r}
          aria-pressed={turn.rating === r}
          onClick={() => act({ kind: "feedback", target: turn.id, rating: r })}
        >
          {r}
        </button>
      ))}
    </div>
  );
}
export function Dashboard({
  data: d,
  open,
  fixture,
}: {
  data: Insights;
  open: (id: string) => void;
  fixture: boolean;
}) {
  function chart(
    title: string,
    list: Insights["human"],
    n: number,
    note: string,
  ) {
    return (
      <article>
        <h3>{title}</h3>
        <small>{note}</small>
        {list.map((row) => (
          <div className="bar" key={row.label}>
            <span>{row.label}</span>
            <meter max={n || 1} value={row.count} aria-label={row.label} />
            <b>{row.count}</b>
          </div>
        ))}
      </article>
    );
  }
  return (
    <>
      {!d.turns && <p>No activity in this period. Try a conversation first.</p>}
      <div className="stats">
        {[
          [d.conversations, "Conversations"],
          [d.turns, "Turns"],
          [d.summary.tokens, "Known tokens"],
          [dollars(d.summary.nanoUSD), "Known list cost"],
        ].map(([n, s]) => (
          <article key={s}>
            <b>{n}</b>
            <small>{s}</small>
          </article>
        ))}
      </div>
      <small>
        {d.summary.unknown} unpriced attempts · Gemini list estimate before
        credits, excludes portal and hosting.
      </small>
      <div className="grid">
        {chart(
          "Human feedback",
          d.human,
          d.ratings,
          d.ratings +
            " ratings / " +
            d.completed +
            " eligible responses · " +
            (d.completed
              ? Math.round((100 * d.ratings) / d.completed) + "% response rate"
              : "no responses"),
        )}
        {chart(
          fixture ? "Simulated tone · fixture" : "AI-inferred tone",
          d.tone,
          d.evaluations,
          d.evaluations +
            " / " +
            d.questions +
            " user messages · " +
            d.uncertain +
            " uncertain · before reply",
        )}
        {chart(
          "Question categories",
          d.categories,
          d.questions,
          d.questions + " typed questions",
        )}
        {chart(
          "Knowledge gaps",
          d.gaps,
          d.turns,
          "Unanswered or partial · category and source version",
        )}
      </div>
      <article>
        <h3>Workflow health</h3>
        <p>
          {d.completed} of {d.turns} completed · {d.providerFailures} provider
          failures · {d.timeouts} model timeouts
        </p>
        {d.stages.map((x) => (
          <p key={x.name}>
            {x.name.replaceAll("_", " ")}
            <small>
              {x.count} steps · {x.ms} ms average · {x.tokens} tokens ·{" "}
              {dollars(x.nanoUSD)}
            </small>
          </p>
        ))}
      </article>
      {d.detail.map((x) => (
        <button className="row" key={x.id} onClick={() => open(x.id)}>
          {x.title}
          <small>
            {x.count} turns · {x.tokens} tokens · {dollars(x.nanoUSD)} known ·{" "}
            {x.unknown} unpriced
          </small>
        </button>
      ))}
    </>
  );
}
