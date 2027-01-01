"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  MessageSquare,
  Bookmark,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesColumn,
  Compass,
  FileUp,
  GitCompareArrows,
  Info,
  LockKeyhole,
  Menu,
  Moon,
  Paperclip,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Smile,
  Meh,
  Frown,
} from "lucide-react";
import {
  active,
  blank,
  reduce,
  ratings,
  persistent,
  ordered,
  questionTurn,
  type Workspace,
  type Turn,
  type Event,
} from "@/lib/demo/model";
import { restore, transaction } from "@/lib/demo/storage";
import { parseLocal, types } from "@/lib/demo/documents";
import type { Profile } from "@/lib/resumes/profile";
import { Problem } from "@/lib/common";
import Terrain from "./Terrain";
import { Sheet, Jobs, Criteria, Review, Sources, Insights } from "./Panels";
import "./portfolio.css";
const navigation = [
  ["Chat", MessageSquare],
  ["Job matches", BriefcaseBusiness],
  ["Saved jobs", Bookmark],
  ["Insights", ChartNoAxesColumn],
] as const;
type View = (typeof navigation)[number][0];
const starters = [
  [GitCompareArrows, "Compare tracks", "Compare Studio and Guided"],
  [CalendarDays, "Check dates", "When does the next cohort start?"],
  [ShieldCheck, "Career outcomes", "Is a job guaranteed?"],
] as const;
const repo = "https://github.com/GauravSRC/Alumnx-Compass";
const external = { target: "_blank", rel: "noopener noreferrer" };
type Panel =
  | { name: "Review evidence"; p: Profile; sample: boolean; remember: boolean }
  | { name: "Sources & receipt"; turn: Turn }
  | { name: "Match details"; row: ReturnType<typeof ordered>[number] }
  | {
      name:
        | "Upload resume"
        | "Reset demo"
        | "Delete conversation"
        | "Delete resume"
        | "About & privacy"
        | "Sample handbook"
        | "Navigation";
    };
function download(state: Workspace) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(persistent(state), null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "compass-history.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export default function Portfolio() {
  const [state, setState] = useState<Workspace>(blank),
    [storage, setStorage] = useState("Loading"),
    [view, setView] = useState<View>("Chat"),
    [panel, sheet] = useState<Panel | null>(null);
  const [text, write] = useState(""),
    [light, theme] = useState(false),
    [busy, setBusy] = useState(false),
    [error, report] = useState(""),
    [failed, failedWrite] = useState(false);
  const db = useRef<IDBDatabase | null>(null),
    current = useRef(state),
    compose = useRef<HTMLTextAreaElement>(null),
    main = useRef<HTMLDivElement>(null);
  const chat = active(state),
    result = chat.result;
  useEffect(() => {
    let alive = true;
    void restore().then(({ db: connection, data }) => {
      if (!alive) {
        connection?.close();
        return;
      }
      db.current = connection;
      current.current = data;
      setState(data);
      setStorage(connection ? "Browser history" : "Temporary session");
    });
    return () => {
      alive = false;
      db.current?.close();
    };
  }, []);
  function dispatch(event: Event) {
    const next = reduce(current.current, event);
    current.current = next;
    setState(next);
    if (db.current)
      void transaction(db.current, next).then(
        () => failedWrite(false),
        () => failedWrite(true),
      );
  }
  function go(v: View) {
    setView(v);
    sheet(null);
    requestAnimationFrame(() => {
      main.current?.scrollTo(0, 0);
      main.current?.focus();
    });
  }
  function select(id: string) {
    dispatch({ type: "select", id });
    write("");
    go(state.chats.find((c) => c.id === id)?.result ? "Job matches" : "Chat");
    if (!id) requestAnimationFrame(() => compose.current?.focus());
  }
  function ask(q: string) {
    if (!q.trim()) return;
    dispatch({ type: "ask", turn: questionTurn(q.trim(), chat) });
    write("");
    requestAnimationFrame(() => {
      compose.current?.focus({ preventScroll: true });
      main.current
        ?.querySelector("section:last-child")
        ?.scrollIntoView({ block: "start" });
    });
  }
  async function parse(file?: File) {
    report("");
    setBusy(true);
    sheet({ name: "Upload resume" });
    try {
      if (!file) {
        const response = await fetch("/local/fictional.pdf");
        if (!response.ok)
          throw new Problem("Couldn’t load the sample. Please retry.");
        const p = await parseLocal(
          new File([await response.blob()], "fictional.pdf", {
            type: types.pdf,
          }),
        );
        sheet({ name: "Review evidence", p, sample: true, remember: false });
      } else {
        const p = await parseLocal(file);
        sheet({ name: "Review evidence", p, sample: false, remember: false });
      }
    } catch (e) {
      report(
        e instanceof Problem
          ? e.message
          : "Couldn’t open the sample. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  const upload = () => {
    report("");
    sheet({ name: "Upload resume" });
  };
  const actions = (
    <div className="row wrap actions">
      <button className="primary" onClick={() => parse()}>
        Try the demo <ArrowRight />
      </button>
      <button className="outline" onClick={upload}>
        <Upload /> Upload resume
      </button>
    </div>
  );
  const nav = (
    <>
      <div className="brand row">
        <Compass />
        Alumnx Compass
      </div>
      <button className="primary new" onClick={() => select("")}>
        <Plus />
        New chat
      </button>
      <nav>
        {navigation.map(([v, Icon]) => (
          <button
            key={v}
            onClick={() => go(v)}
            aria-current={view === v ? "page" : undefined}
          >
            <Icon />
            {v}
            {v === "Saved jobs" && !!result?.saved.length && (
              <small>{result.saved.length}</small>
            )}
          </button>
        ))}
      </nav>
      <div className="recent">
        <h4>Recent chats</h4>
        {!state.chats.length && (
          <small>Start a conversation to see it here.</small>
        )}
        {state.chats.map((c) => (
          <button
            className="history-row"
            key={c.id}
            aria-current={c === chat ? "true" : undefined}
            onClick={() => select(c.id)}
          >
            <MessageSquare />
            <span>{c.title}</span>
          </button>
        ))}
      </div>
      <div className="lower">
        <button onClick={() => sheet({ name: "About & privacy" })}>
          <Info />
          About &amp; privacy
        </button>
        <button onClick={() => sheet({ name: "Reset demo" })}>
          <RotateCcw />
          Reset demo
        </button>
        <footer>
          Independent portfolio prototype · Built by Gaurav Singh
          <div className="row">
            <a {...external} href={repo}>
              GitHub <ArrowUpRight />
            </a>
            <a {...external} href="https://gauravsrc.netlify.app/">
              Portfolio <ArrowUpRight />
            </a>
          </div>
        </footer>
      </div>
    </>
  );
  const confirm =
    panel?.name === "Delete resume" ||
    panel?.name === "Delete conversation" ||
    panel?.name === "Reset demo"
      ? panel.name
      : null;
  return (
    <div className={"portfolio" + (light ? " light" : "")}>
      <aside>{nav}</aside>
      <div className="stage">
        <header className="spread">
          <div className="row">
            <button
              className="hamburger"
              aria-label="Open navigation"
              onClick={() => sheet({ name: "Navigation" })}
            >
              <Menu />
            </button>
            <div className="status">
              <b>Portfolio demo</b>
              <span>Sample data · No AI/API calls</span>
            </div>
          </div>
          <div className="row">
            <small className="lock">
              <LockKeyhole />
              {failed ? "Temporary session" : storage}
            </small>
            <button
              aria-label={light ? "Dark mode" : "Light mode"}
              onClick={() => theme(!light)}
            >
              {light ? <Moon /> : <Sun />}
            </button>
          </div>
        </header>
        {failed && (
          <div role="alert">
            Storage write failed. Changes are temporary. Older records may
            remain. Reload if another tab changed your history, or use Reset
            demo to clear it.
          </div>
        )}
        {storage === "Loading" ? (
          <div className="loading" role="status">
            Opening Compass…
          </div>
        ) : (
          <>
            <main tabIndex={-1} ref={main}>
              {chat.id && view !== "Insights" && (
                <div className="spread wrap tools content">
                  <strong>{chat.title}</strong>
                  <div className="row">
                    {result && (
                      <button onClick={() => sheet({ name: "Delete resume" })}>
                        Delete resume
                      </button>
                    )}
                    <button
                      aria-label="Delete conversation"
                      title="Delete conversation"
                      onClick={() => sheet({ name: "Delete conversation" })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              )}
              <div
                className={
                  "content " + (!chat.id && view === "Chat" ? "start" : "")
                }
              >
                {view === "Insights" ? (
                  <Insights state={state} open={select} />
                ) : view !== "Chat" ? (
                  result ? (
                    <Jobs
                      result={failed ? { ...result, remember: false } : result}
                      review={() =>
                        sheet({
                          name: "Review evidence",
                          p: result.profile,
                          sample: result.sample,
                          remember: result.remember,
                        })
                      }
                      dispatch={dispatch}
                      inspect={(row) => sheet({ name: "Match details", row })}
                      savedOnly={view === "Saved jobs"}
                    />
                  ) : (
                    <>
                      <h1>{view}</h1>
                      <p>
                        Start with a fictional PDF or review your own resume to
                        explore 14 sample jobs in this chat.
                      </p>
                      {actions}
                    </>
                  )
                ) : (
                  <>
                    {!chat.turns.length ? (
                      <>
                        <div className="hero">
                          <Terrain />
                          <div className="hero-copy">
                            <div className="mobile-brand">
                              <Compass />
                              Alumnx Compass
                            </div>
                            <h1>
                              Find your <em>direction.</em>
                            </h1>
                            <p>
                              Ask about training tracks or see how your resume
                              matches fictional jobs, one requirement at a time.
                            </p>
                            {result ? (
                              <button
                                className="primary"
                                onClick={() => go("Job matches")}
                              >
                                View job matches <ArrowRight />
                              </button>
                            ) : (
                              actions
                            )}
                            {!result && (
                              <small>
                                Try a fictional resume in one click.
                              </small>
                            )}
                          </div>
                        </div>
                        <div className="spread wrap prompt-head">
                          <h3>Ask the handbook</h3>
                          <button
                            className="link"
                            onClick={() => sheet({ name: "Sample handbook" })}
                          >
                            <BookOpen />
                            Sample handbook
                          </button>
                        </div>
                        <div className="starters">
                          {starters.map(([Icon, label, q]) => (
                            <button key={q} onClick={() => ask(q)}>
                              <span className="spread">
                                <Icon />
                                <ArrowUpRight />
                              </span>
                              <b>{label}</b>
                              <span>{q}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div aria-live="polite">
                        {chat.turns.map((turn) => (
                          <section className="turn" key={turn.id}>
                            <div className="bubble">{turn.question}</div>
                            <h3 className="row">
                              <Compass /> Compass{" "}
                              <small>Retrieval &amp; rules · No LLM</small>
                            </h3>
                            <p>{turn.answer.intro}</p>
                            {turn.answer.sources.map((s, i) => (
                              <button
                                key={s.id}
                                className="quote citation"
                                onClick={() =>
                                  sheet({ name: "Sources & receipt", turn })
                                }
                              >
                                <strong>
                                  [{i + 1}] {s.heading}
                                </strong>
                                {s.excerpt}
                              </button>
                            ))}
                            <div className="spread wrap">
                              <button
                                className="link"
                                onClick={() =>
                                  sheet({ name: "Sources & receipt", turn })
                                }
                              >
                                <BookOpen />
                                Sources &amp; receipt
                              </button>
                              <div className="row wrap feedback">
                                {ratings.map((label, i) => {
                                  const Icon = [Smile, Meh, Frown][i];
                                  return (
                                    <button
                                      key={label}
                                      aria-pressed={turn.rating === label}
                                      onClick={() =>
                                        dispatch({
                                          type: "rate",
                                          id: turn.id,
                                          value: label,
                                        })
                                      }
                                    >
                                      <Icon />
                                      {label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </section>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </main>
            {view === "Chat" && (
              <div className="composer content">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(text);
                  }}
                >
                  <button
                    type="button"
                    aria-label="Attach resume"
                    onClick={upload}
                  >
                    <Paperclip />
                  </button>
                  <textarea
                    placeholder="Ask about tracks, fees or mentoring…"
                    aria-label="Ask the handbook"
                    rows={1}
                    value={text}
                    maxLength={600}
                    onChange={(e) => write(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        ask(text);
                      }
                    }}
                  />
                  <button
                    className="primary"
                    disabled={!text.trim()}
                    aria-label="Send question"
                  >
                    <ArrowUp />
                  </button>
                </form>
                <small>
                  Fictional handbook ·{" "}
                  {storage === "Browser history" && !failed
                    ? "Chats saved in this browser"
                    : "Temporary session"}{" "}
                  · Avoid personal details
                </small>
              </div>
            )}
          </>
        )}
      </div>
      {panel && (
        <Sheet
          key={panel.name}
          title={panel.name}
          close={() => {
            if (!busy) sheet(null);
          }}
        >
          {panel.name === "Navigation" && (
            <div className="mobile-nav">{nav}</div>
          )}
          {panel.name === "Upload resume" && (
            <>
              <p>
                Files stay in this browser. Review short excerpts before
                matching. We discard the file and full text. Saving evidence on
                this device is optional.
              </p>
              <small>
                PDF or DOCX · 5 MB · 10 pages or 1,200 paragraphs · No scanned
                pages or locked files
              </small>
              {busy ? (
                <p role="status">Reading document locally…</p>
              ) : (
                <>
                  <label className="panel">
                    <span className="row">
                      <FileUp />
                      Choose a resume
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void parse(f);
                      }}
                    />
                  </label>
                  {error && <p role="alert">{error}</p>}
                  <button className="primary" onClick={() => parse()}>
                    Use fictional resume
                  </button>
                  <p>
                    Download the fictional sample as{" "}
                    <a download href="/local/fictional.pdf">
                      PDF
                    </a>{" "}
                    or{" "}
                    <a download href="/local/fictional.docx">
                      DOCX
                    </a>
                    .
                  </p>
                </>
              )}
            </>
          )}
          {panel.name === "Review evidence" && (
            <Review
              p={panel.p}
              remember={panel.remember}
              canStore={storage === "Browser history" && !failed}
              onMatch={(profile, remember) => {
                dispatch({
                  type: "match",
                  profile,
                  remember,
                  sample: panel.sample,
                });
                go("Job matches");
              }}
            />
          )}
          {panel.name === "Match details" && <Criteria row={panel.row} />}
          {panel.name === "Sources & receipt" && <Sources turn={panel.turn} />}
          {panel.name === "Sample handbook" && <Sources />}
          {panel.name === "About & privacy" && (
            <>
              <h3>How Compass works</h3>
              <p>
                Independent technical prototype by Gaurav Singh. This is not an
                official Alumnx service. The Atlas training handbook, prices,
                dates and jobs are fictional.
              </p>
              <p>
                This demo uses retrieval and rules, not an LLM. It ranks sample
                passages by heading and word overlap. The tone heuristic is
                uncertain and separate from your feedback.
              </p>
              <p>
                PDF.js or a Word XML reader extracts text in your browser.
                Review the evidence before comparing it to required and
                preferred job criteria. No model, job portal or cloud storage
                receives your input.
              </p>
              <h3>{failed ? "Temporary session" : storage}</h3>
              <p>
                Chats and ratings are saved in IndexedDB when available. Resume
                evidence, matches and saves require opt-in. Other people using
                this browser profile could read these records. They are
                unencrypted and can be evicted. There is no sync.
              </p>
              <p>
                Export includes conversations and any evidence marked for
                storage. Keep the file private. Reset removes local demo
                records, leaving any downloaded copies on your device.
              </p>
              <div className="row wrap">
                <button className="outline" onClick={() => download(state)}>
                  Export history
                </button>
                <button onClick={() => sheet({ name: "Reset demo" })}>
                  Reset demo
                </button>
              </div>
              <p>
                <a
                  {...external}
                  href={repo + "/blob/main/docs/ARCHITECTURE.md"}
                >
                  View architecture ↗
                </a>
              </p>
            </>
          )}
          {confirm && (
            <>
              <p>
                {confirm === "Reset demo"
                  ? "Remove every local conversation, rating and resume, including saved jobs?"
                  : confirm === "Delete resume"
                    ? "Remove evidence, matches and saved jobs for this chat?"
                    : "Remove this chat, ratings, resume and all its matches and saved jobs?"}{" "}
                This cannot be undone.
              </p>
              <div className="row">
                <button
                  className="primary"
                  onClick={() => {
                    dispatch({
                      type:
                        confirm === "Delete resume"
                          ? "forget"
                          : confirm === "Reset demo"
                            ? "reset"
                            : "delete",
                    });
                    write("");
                    go("Chat");
                  }}
                >
                  {confirm}
                </button>
                <button onClick={() => sheet(null)}>Cancel</button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
