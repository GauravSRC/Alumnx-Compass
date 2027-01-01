import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronRight,
  FileText,
  Minus,
  X,
} from "lucide-react";
import {
  analysis,
  ordered,
  pool,
  poolId,
  type Result,
  type Event,
  type Workspace,
  type Turn,
} from "@/lib/demo/model";
import { edition, handbook } from "@/lib/demo/knowledge";
import { correct, experience, type Profile } from "@/lib/resumes/profile";
import { empty, type Pref } from "@/lib/matching/rank";
import { id, Problem } from "@/lib/common";
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const before = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet-body">
        <div className="spread sheet-head">
          <h2>{title}</h2>
          <button aria-label="Close panel" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Review({
  p,
  remember,
  canStore,
  onMatch,
}: {
  p: Profile;
  remember: boolean;
  canStore: boolean;
  onMatch: (p: Profile, save: boolean) => void;
}) {
  const [keep, setKeep] = useState(canStore && remember),
    [remove, setRemove] = useState<string[]>([]),
    [add, setAdd] = useState(""),
    [error, setError] = useState("");
  const months = experience(p.facts),
    intern = experience(p.facts, "internship");
  return (
    <>
      <p>
        Check the excerpts below and uncheck anything incorrect. Corrections
        replace this chat’s earlier matches and saves.
      </p>
      <div className="panel">
        <b>
          {p.parser} · {p.facts.length} facts
        </b>
        <small>
          Employment · {months ? months + " months" : "unknown"} &nbsp;
          Internship · {intern ? intern + " months" : "unknown"}
        </small>
      </div>
      {p.facts.map((f) => (
        <label key={f.id} className="fact">
          <input
            type="checkbox"
            checked={!remove.includes(f.id)}
            onChange={(e) =>
              setRemove(
                e.target.checked
                  ? remove.filter((k) => k !== f.id)
                  : [...remove, f.id],
              )
            }
          />
          <span>
            <strong>{f.value}</strong>
            <small>
              {f.kind} · {f.strength} · {f.label}
            </small>
            {f.quote !== f.value && <span className="quote">{f.quote}</span>}
          </span>
        </label>
      ))}
      <input
        className="field"
        aria-label="Add a skill"
        value={add}
        maxLength={60}
        placeholder="Add a missing skill"
        onChange={(e) => setAdd(e.target.value)}
      />
      <label className="fact">
        <input
          checked={keep}
          disabled={!canStore}
          type="checkbox"
          onChange={(e) => setKeep(e.target.checked)}
        />
        <span>
          Remember evidence, matches and saves in this browser
          <small>
            {canStore
              ? "Optional. Unencrypted. When off, this resume disappears on reload."
              : "Storage unavailable. Resume evidence stays in this session."}
          </small>
        </span>
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="stick">
        <button
          className="primary"
          disabled={remove.length === p.facts.length && !add.trim()}
          onClick={() => {
            try {
              const profile = correct(p, remove, add.trim(), id());
              onMatch({ ...profile, original: [], changes: [] }, keep);
            } catch (e) {
              setError(
                e instanceof Problem ? e.message : "Check these details.",
              );
            }
          }}
        >
          <Check /> Find matches
        </button>
      </div>
    </>
  );
}
type Match = ReturnType<typeof ordered>[number];
const pct = (v: number) => Math.round(v * 100) + "%";
const range = (lo: number, hi: number) =>
  pct(lo) === pct(hi) ? pct(lo) : pct(lo) + "–" + pct(hi);
export function Criteria({ row }: { row: Match }) {
  const { job: j, fit, matrix, constraints, components } = row;
  return (
    <>
      <small>Fictional demo listing</small>
      <h2>{j.title}</h2>
      <p>
        {j.company} · {j.location || "Location unspecified"} ·{" "}
        {j.mode || "Mode unspecified"}
      </p>
      <h3>View criteria</h3>
      <p>{j.description}</p>
      <h3>Why this matched</h3>
      <div className="panel">
        <strong>
          Relative fit ·{" "}
          {fit.lower === null ? "Unknown" : range(fit.lower, fit.upper!)}
        </strong>
        <small>
          {pct(fit.coverage)} evidence coverage. The range shows missing
          information. It cannot predict hiring.
        </small>
        <details>
          <summary>How the score works</summary>
          <p>
            Required skills weigh 45, preferred 15, role 20, experience 10 and
            preferences 10. Unknown components contribute zero at the lower end
            and their full weight at the upper end. Unused preferences drop out.
          </p>
          {Object.entries(components).map(([k, v]) => (
            <div key={k} className="spread">
              <span>{k}</span>
              <b>
                {typeof v === "number"
                  ? pct(v)
                  : v === "na"
                    ? "unused"
                    : "unknown"}
              </b>
            </div>
          ))}
        </details>
      </div>
      {constraints.map((c, i) => (
        <div className="clause" key={i}>
          <b>
            {c.field} · {c.result}
          </b>
          <small>{c.reason}</small>
        </div>
      ))}
      <h3>Evidence</h3>
      {!matrix.length && <p>Missing criteria. More information is needed.</p>}
      {matrix.map((m, i) => (
        <div key={i} className="clause">
          <b>
            {m.name} · {m.status.replaceAll("_", " ")}
          </b>
          <small>
            {/^(required|preferred):/i.test(m.quote)
              ? m.quote
              : (m.preferred ? "Preferred" : "Required") + " · " + m.quote}
          </small>
          {m.span ? (
            <blockquote>
              {m.span.quote}
              <small>
                {m.span.label} · characters {m.span.start}–{m.span.end}
              </small>
            </blockquote>
          ) : (
            <p>
              No supporting span found. This skill may be missing from the
              resume.
            </p>
          )}
        </div>
      ))}
    </>
  );
}
export function Jobs({
  result,
  dispatch,
  inspect,
  review,
  savedOnly,
}: {
  result: Result;
  dispatch: (e: Event) => void;
  inspect: (r: Match) => void;
  review: () => void;
  savedOnly: boolean;
}) {
  const { prefs, saved, previous } = result;
  const rows = ordered(result);
  const options = {
    mode: ["Remote", "Onsite", "Hybrid"],
    location: [...new Set(pool.map((j) => j.location).filter(Boolean))],
    role: [...new Set(pool.map((j) => j.title))].sort(),
  };
  const update = (prefs: Pref) => dispatch({ type: "preferences", prefs });
  return (
    <>
      <div className="spread wrap">
        <h1>{savedOnly ? "Saved jobs" : "Job matches"}</h1>
        <button className="outline" onClick={review}>
          <FileText /> Review resume
        </button>
      </div>
      <p>
        {result.sample ? "Fictional resume" : "Personal resume"} ·{" "}
        {result.remember ? "Saved on this device" : "Session only"} ·{" "}
        {result.profile.facts.length} facts
      </p>
      {!savedOnly && (
        <>
          <div className="filters">
            {(["mode", "role", "location"] as const).map((k) => (
              <label key={k}>
                {k === "mode"
                  ? "Work mode"
                  : k === "role"
                    ? "Role"
                    : "Location"}
                <select
                  aria-label={
                    k === "mode"
                      ? "Work mode"
                      : k === "role"
                        ? "Role"
                        : "Location"
                  }
                  className="field"
                  value={prefs[k]}
                  onChange={(e) => update({ ...prefs, [k]: e.target.value })}
                >
                  <option value={empty[k]}>Any</option>
                  {options[k].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
            <button onClick={() => update(empty)}>Clear</button>
          </div>
          <small className="receipt">
            {poolId} · Same pool of {pool.length} jobs ·{" "}
            {result.reason || "Ranked by resume evidence"} · 0 model calls
          </small>
          <p className="hint">
            Preferences reorder this list. Conflicts stay visible at the bottom.
          </p>
        </>
      )}
      {savedOnly && !saved.length && (
        <p>Use Save on a listing to keep it here.</p>
      )}
      {rows.map((row, i) => {
        const { job: j, fit, group } = row,
          bookmarked = saved.includes(j.key);
        if (savedOnly && !bookmarked) return null;
        const before = previous.indexOf(j.key),
          change = before - i;
        return (
          <article className="listing panel" key={j.key}>
            <div className="spread">
              <small>Fictional demo listing</small>
              <button
                aria-pressed={bookmarked}
                onClick={() => dispatch({ type: "save", key: j.key })}
              >
                <Bookmark fill={bookmarked ? "currentColor" : "none"} />
                {bookmarked ? "Unsave" : "Save"}
              </button>
            </div>
            <div className="spread wrap">
              <h3>
                #{i + 1} {j.title}
              </h3>
              <b className={"tag g" + group}>
                {
                  [
                    "Stronger evidence",
                    "Needs clarification",
                    "Preference conflict",
                  ][group]
                }
              </b>
            </div>
            <p>
              {j.company} · {j.location || "Location unknown"} ·{" "}
              {j.mode || "Mode unknown"}
            </p>
            <div className="wrap row">
              <b>
                {fit.lower === null
                  ? "Fit unknown"
                  : range(fit.lower, fit.upper!) + " fit"}
              </b>
              <small>{pct(fit.coverage)} coverage</small>
              {before >= 0 && (
                <small className="delta">
                  {change > 0 ? (
                    <ArrowUp />
                  ) : change < 0 ? (
                    <ArrowDown />
                  ) : (
                    <Minus />
                  )}
                  Previously #{before + 1}
                </small>
              )}
            </div>
            <div className="row wrap">
              <button className="link" onClick={() => inspect(row)}>
                View criteria <ChevronRight />
              </button>
              <button className="link" onClick={() => inspect(row)}>
                Why this matched <ChevronRight />
              </button>
            </div>
          </article>
        );
      })}
    </>
  );
}
export function Sources({ turn }: { turn?: Turn }) {
  return (
    <>
      <p>{edition} · Illustrative passages</p>
      {turn && (
        <>
          <h3>{turn.question}</h3>
          <p>
            Heading-weighted retrieval selects passages using rules. Relevance
            measures text overlap, never truth.
          </p>
        </>
      )}
      {(turn ? turn.answer.sources : handbook).map((s, i) => (
        <article className="panel" key={s.id}>
          <small>
            {i + 1} · demo_source / {s.id}
          </small>
          <h3>{s.heading}</h3>
          <p>
            <mark>{s.excerpt}</mark>
          </p>
          {"score" in s && (
            <small>Retrieval relevance · {String(s.score)}</small>
          )}
        </article>
      ))}
      {turn && (
        <>
          <h3>Query receipt</h3>
          <p>
            {turn.answer.kind} · {turn.category} · {turn.answer.sources.length}{" "}
            passages
          </p>
          <p>
            Rule-based tone heuristic · {turn.tone}{" "}
            {turn.uncertain ? "· uncertain" : ""}
          </p>
          <small>
            No model calls in this demo · 0 tokens · $0.00 API usage
          </small>
        </>
      )}
    </>
  );
}
export function Insights({
  state,
  open,
}: {
  state: Workspace;
  open: (id: string) => void;
}) {
  const d = analysis(state);
  function bars(
    title: string,
    values: typeof d.categories,
    n: number,
    note: string,
  ) {
    return (
      <article className="panel">
        <h3>{title}</h3>
        <small>{note}</small>
        {values.map((x) => (
          <div key={x.label} className="bar">
            <span>{x.label}</span>
            <meter aria-label={x.label} min="0" max={n || 1} value={x.count} />
            <b>{x.count}</b>
          </div>
        ))}
      </article>
    );
  }
  return (
    <>
      <h1>Insights</h1>
      <p>
        Activity in this browser · {d.questions}{" "}
        {d.questions === 1 ? "question" : "questions"} across{" "}
        {state.chats.length}{" "}
        {state.chats.length === 1 ? "conversation" : "conversations"}
      </p>
      {!d.questions && (
        <p>Ask a question in Chat to start tracking your activity.</p>
      )}
      <div className="panel spread wrap">
        <span>
          <b>No model calls in this demo</b>
          <small>Actual usage for all conversations</small>
        </span>
        <strong>0 tokens · $0.00 API usage</strong>
      </div>
      <div className="metrics">
        {bars(
          "Human feedback",
          d.human,
          d.ratings,
          d.ratings +
            " of " +
            d.questions +
            (d.questions === 1 ? " reply rated" : " replies rated"),
        )}
        {bars(
          "Rule-based tone heuristic",
          d.tone,
          d.questions,
          d.unknown + " uncertain · based on your wording",
        )}
      </div>
      {bars(
        "Question categories",
        d.categories,
        d.questions,
        d.gaps + " partial or unanswered",
      )}
      <h3>Conversations</h3>
      {state.chats.map((c) => (
        <button
          key={c.id}
          className="history-row spread"
          onClick={() => open(c.id)}
        >
          <span>{c.title}</span>
          <small>
            {c.turns.length} {c.turns.length === 1 ? "question" : "questions"} ·
            0 tokens · $0
          </small>
        </button>
      ))}
    </>
  );
}
