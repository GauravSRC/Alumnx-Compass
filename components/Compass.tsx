"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  BookOpen,
  ArrowUpRight,
  BriefcaseBusiness,
  ArrowUp,
  PanelsTopLeft,
  CheckCheck,
  Compass as North,
  History,
  LockKeyhole,
  Menu,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Settings2,
  Sun,
  Moon,
  Bookmark,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Trash2,
  Files,
  GraduationCap,
  Map,
  PanelLeftClose,
  X,
} from "lucide-react";
import { id } from "@/lib/config";
import {
  fresh,
  type Action,
  type Chat,
  type Index,
  type Turn,
} from "@/lib/agent/state";
import type { Insights } from "@/lib/analytics";
import {
  Dashboard,
  Drawer,
  Matches,
  Preferences,
  Receipt,
  Review,
  Rating,
} from "./Details";
type Info = { history: Index[]; operator?: boolean; chat: Chat | null };
const prompts = [
  {
    title: "Compare programs",
    icon: GraduationCap,
    text: "Compare the Standard and Placement Support plans and fees.",
  },
  {
    title: "Find matching jobs",
    icon: BriefcaseBusiness,
    text: "Upload your resume",
  },
  {
    title: "Explore a career path",
    icon: Map,
    text: "How should I prepare for a career as an FDE?",
  },
];
function Emblem() {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" className="emblem">
      <circle
        cx="80"
        cy="80"
        r="68"
        fill="none"
        stroke="currentColor"
        opacity=".22"
      />
      <circle
        cx="80"
        cy="80"
        r="57"
        fill="none"
        stroke="currentColor"
        strokeDasharray="1 6.46"
        strokeWidth="6"
        opacity=".5"
      />
      <circle
        cx="80"
        cy="80"
        r="46"
        fill="var(--panel)"
        stroke="currentColor"
        strokeOpacity=".25"
      />
      {[0, 90, 180, 270].map((a) => (
        <path
          key={a}
          d="M80 6V19"
          transform={"rotate(" + a + " 80 80)"}
          stroke="currentColor"
          strokeWidth="2"
        />
      ))}
      <g transform="rotate(36 80 80)">
        <path d="M80 24L96 80L80 136L64 80Z" fill="currentColor" />
        <path d="M80 24L80 80L64 80Z" fill="white" opacity=".5" />
        <path d="M64 80H96L80 136Z" fill="#28736e" />
        <path d="M80 80H96L80 136Z" fill="#42a395" />
        <circle
          cx="80"
          cy="80"
          r="6"
          fill="#0d242a"
          stroke="currentColor"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
export default function Compass() {
  const [mode, setMode] = useState("loading"),
    [error, setError] = useState(""),
    [toast, notify] = useState(""),
    [history, setHistory] = useState<Index[]>([]),
    [operator, setOperator] = useState(false);
  const [chat, setChat] = useState<Chat>(),
    [screen, show] = useState("Chat"),
    [drawer, open] = useState(""),
    [collapsed, collapse] = useState(false),
    [light, theme] = useState(false);
  const [turn, inspect] = useState<Turn>(),
    [query, filter] = useState(""),
    [text, write] = useState(""),
    [busy, status] = useState(""),
    [drag, hover] = useState(false),
    [pending, selectFile] = useState<File>();
  const [analytics, report] = useState<Insights>(),
    [range, dates] = useState({ from: "", to: "" }),
    [email, setEmail] = useState("");
  const api = useRef<SupabaseClient | null>(null),
    started = useRef(false),
    stop = useRef<AbortController | null>(null),
    input = useRef<HTMLInputElement>(null),
    composer = useRef<HTMLTextAreaElement>(null),
    thread = useRef<HTMLDivElement>(null),
    retry = useRef<(() => void) | null>(null);
  const fixture = mode === "fixture";
  const request = useCallback(
    async (path = "", body?: FormData | object, signal?: AbortSignal) => {
      const token = (await api.current?.auth.getSession())?.data.session
        ?.access_token;
      const form = body instanceof FormData;
      const res = await fetch("/api/compass" + path, {
        signal: signal || AbortSignal.timeout(30000),
        cache: "no-store",
        method: body ? "POST" : "GET",
        headers: {
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...(form ? {} : { "Content-Type": "application/json" }),
        },
        body: form ? body : body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Request failed.");
      return data;
    },
    [],
  );
  function accept(data: Info) {
    setHistory(data.history);
    setChat(data.chat || fresh(id()));
    if (data.operator !== undefined) setOperator(data.operator);
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function start() {
      theme(localStorage.getItem("theme") === "light");
      const info = await (
        await fetch("/api/health", { cache: "no-store" })
      ).json();
      if (!info.ready) throw Error(info.error);
      if (info.mode === "live") {
        const client = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        );
        api.current = client;
        if (!(await client.auth.getSession()).data.session) {
          const { error } = await client.auth.signInAnonymously();
          if (error)
            throw Error(
              "Guest access unavailable. Check Supabase anonymous sign-in.",
            );
        }
      }
      accept(await request());
      setMode(info.mode);
    }
    start().catch((e) => {
      setMode("setup");
      setError(e.message);
    });
  }, [request]);
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 3300);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (thread.current) {
      const last = thread.current.lastElementChild as HTMLElement | null;
      thread.current.scrollTop = last
        ? Math.min(last.offsetTop - 20, thread.current.scrollHeight)
        : 0;
    }
  }, [chat?.turns.length, chat?.id, screen]);
  useEffect(() => {
    if (screen !== "Insights" && screen !== "Operator") return;
    let active = true;
    request(
      "?insights=1&operator=" +
        Number(screen === "Operator") +
        "&" +
        new URLSearchParams(range),
    )
      .then((x) => {
        if (active) report(x);
      })
      .catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, [screen, range, request]);
  function view(name: string) {
    open("");
    show(name);
    setError("");
    report(undefined);
  }
  async function load(key: string) {
    if (busy) return;
    view("Chat");
    try {
      const data = await request("?id=" + key);
      setChat(data.chat);
    } catch {
      setError("Conversation unavailable. Reload history.");
    }
  }
  function reset() {
    if (!busy && chat) {
      view("Chat");
      setChat(fresh(id()));
      write("");
      setTimeout(() => composer.current?.focus(), 20);
    }
  }
  async function send(
    data: Omit<Action, "conversation" | "key">,
    file?: File,
    key = id(),
  ) {
    if (busy || !chat) return;
    const a: Action = { ...data, key, conversation: chat.id };
    const ctrl = new AbortController();
    stop.current = ctrl;
    const timeout = setTimeout(() => ctrl.abort(), 118000);
    const progress = fixture
      ? undefined
      : setInterval(() => {
          request("?run=" + key)
            .then((x) => {
              if (stop.current === ctrl && x.stage)
                status(x.stage.replaceAll("_", " "));
            })
            .catch(() => {});
        }, 2400);
    status(
      file
        ? "Reading document"
        : a.kind === "search"
          ? "Searching jobs"
          : "Working",
    );
    if (data.kind !== "save" && data.kind !== "feedback") {
      open("");
      show("Chat");
    }
    setError("");
    retry.current = null;
    let form: FormData | undefined;
    try {
      if (file) {
        if (!/\.(docx|pdf)$/i.test(file.name))
          throw Error("Convert this file to PDF or DOCX first.");
        if (!file.size || file.size > 5242880)
          throw Error("Choose a file up to 5 MB.");
        if (fixture) {
          form = new FormData();
          form.append("file", file);
          form.append("action", JSON.stringify(a));
        } else {
          const db = api.current!,
            user = (await db.auth.getUser()).data.user;
          if (!user) throw Error("Sign in again.");
          a.object = id() + "." + file.name.split(".").pop()!.toLowerCase();
          const result = await db.storage
            .from("compass-private")
            .upload(user.id + "/" + a.object, file, { upsert: false });
          if (result.error)
            throw Error("Private upload failed. Check format and session.");
        }
      }
      const info = (await request("", form || a, ctrl.signal)) as Info;
      accept(info);
      if (
        data.kind === "forget" ||
        data.kind === "delete" ||
        data.kind === "upload"
      ) {
        inspect(undefined);
        selectFile(undefined);
      }
      if (data.kind === "chat")
        write((current) => (current.trim() === data.text ? "" : current));
      const last = info.chat?.turns.at(-1);
      if (last?.key === key && last.error)
        retry.current = () => send(data, file);
      else if (data.kind !== "chat")
        notify(
          {
            save: data.saved ? "Job saved" : "Job removed",
            feedback: "Feedback saved",
            forget: "Resume deleted",
            delete: "Conversation deleted",
            correct: "Profile corrected",
            preferences: "Preferences updated",
            upload: "Resume ready",
            search: "Search complete",
          }[data.kind],
        );
    } catch (e) {
      retry.current = () => send(data, file, key);
      setError(
        ctrl.signal.aborted
          ? "Stopped waiting. Reload history to check completion before retrying."
          : e instanceof Error
            ? e.message
            : "Could not finish.",
      );
    } finally {
      clearTimeout(timeout);
      clearInterval(progress);
      status("");
      stop.current = null;
    }
  }
  function filePrompt(f?: File) {
    if (f) {
      selectFile(f);
      open("Review upload");
    }
  }
  function pick() {
    input.current?.click();
  }
  function message(q: string) {
    if (q.trim()) send({ kind: "chat", text: q.trim() });
  }
  function toggle() {
    const update = () => {
      theme(!light);
      localStorage.setItem("theme", light ? "dark" : "light");
    };
    if (
      document.startViewTransition &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      document.startViewTransition(update);
    else update();
  }
  async function link(recover = false) {
    const auth = api.current!.auth;
    const result = recover
      ? await auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: location.origin,
          },
        })
      : await auth.updateUser({ email }, { emailRedirectTo: location.origin });
    notify(
      result.error
        ? "Email unavailable. Check provider settings."
        : "Check your inbox for a secure link.",
    );
  }
  const rail = (
    <>
      <div className="brand">
        <North /> Compass
      </div>
      <button className="primary new" disabled={!!busy} onClick={reset}>
        <Plus />
        New conversation
      </button>
      <div className="nav">
        {[
          ["Saved jobs", Bookmark],
          ["Insights", ChartNoAxesCombined],
          ["Settings", Settings2],
          ...(operator ? [["Operator", PanelsTopLeft] as const] : []),
        ].map(([title, Icon]) => (
          <button
            key={String(title)}
            className={screen === title ? "selected" : ""}
            onClick={() => view(String(title))}
          >
            <Icon />
            {String(title)}
          </button>
        ))}
      </div>
      <div className="caption">
        <History /> Conversations
      </div>
      <label className="search">
        <Search />
        <input
          aria-label="Search history"
          placeholder="Search history"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
      </label>
      <div className="history">
        {history
          .filter((h) => h.title.toLowerCase().includes(query.toLowerCase()))
          .map((h) => (
            <button
              key={h.id}
              className={
                chat?.id === h.id && screen === "Chat" ? "selected" : ""
              }
              onClick={() => load(h.id)}
            >
              <MessageSquare />
              <span>{h.title}</span>
            </button>
          ))}
        {!history.length && <small>Your conversations will appear here.</small>}
      </div>
      <div className="foot">
        <div className="avatar">GS</div>
        <div>
          <b>Gaurav Singh</b>
          <small>Talent Hunt submission</small>
        </div>
      </div>
    </>
  );
  const review = chat?.turns.findLast(
    (t) =>
      t.profile === chat.profile?.version &&
      ["upload", "correct"].includes(t.kind),
  );
  const latest = chat?.turns.findLast(
    (t) => !!t.search && t.search === chat.search?.id,
  );
  return (
    <div
      className={
        "app " + (light ? "light " : "") + (collapsed ? "collapsed" : "")
      }
    >
      {chat && <aside>{rail}</aside>}
      <main>
        <header>
          <div className="actions">
            <button
              aria-label="History menu"
              className="mobile"
              onClick={() => open("Navigation")}
            >
              <Menu />
            </button>
            <button
              aria-label="Toggle sidebar"
              className="desktop"
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeftClose />
            </button>
            <strong>Alumnx Compass</strong>
            {fixture && <small className="badge">Fixture</small>}
          </div>
          <div className="actions">
            <small className="desktop">
              <LockKeyhole /> Private session
            </small>
            <button aria-label="Toggle theme" onClick={toggle}>
              {light ? <Moon /> : <Sun />}
            </button>
            {chat && (
              <button
                aria-label="What I remember"
                onClick={() => open("Memory")}
              >
                <SlidersHorizontal />
              </button>
            )}
          </div>
        </header>
        {error && (
          <div className="alert" role="alert">
            {error}{" "}
            <button
              onClick={() =>
                retry.current ? retry.current() : location.reload()
              }
            >
              Retry
            </button>
          </div>
        )}
        {!chat ? (
          <div className="welcome">
            <Emblem />
            <h1>{mode === "setup" ? "Setup needed" : "Opening Compass…"}</h1>
            {mode === "setup" && (
              <>
                <p>
                  Live chat needs the project owner’s connection settings. The
                  local fixture works without credentials.
                </p>
                <div className="actions">
                  <a
                    className="link"
                    href="https://github.com/GauravSRC/Alumnx-Compass/blob/main/docs/MANUAL_ACTIONS.md"
                  >
                    Setup instructions <ArrowUpRight />
                  </a>
                  <a
                    className="link"
                    href="https://github.com/GauravSRC/Alumnx-Compass/blob/main/docs/ALUMNX_COMPASS_ARCHITECTURE.pdf"
                  >
                    View architecture <ArrowUpRight />
                  </a>
                </div>
                <small>Talent Hunt submission by Gaurav Singh</small>
              </>
            )}
          </div>
        ) : screen === "Chat" ? (
          <>
            <div className="thread" ref={thread}>
              {!chat.turns.length ? (
                <div className="welcome">
                  <Emblem />
                  <h1>
                    Where would you like to <em>go?</em>
                  </h1>
                  <p>
                    Explore Alumnx programs and find jobs that fit your
                    experience.
                  </p>
                  <div className="cards">
                    {prompts.map(({ title, text: q, icon: Icon }, i) => (
                      <button
                        key={title}
                        onClick={() => (i === 1 ? pick() : message(q))}
                      >
                        <div className="spread">
                          <span className={"tile t" + i}>
                            <Icon />
                          </span>
                          <ArrowUpRight />
                        </div>
                        <b>{title}</b>
                        <small>
                          {
                            [
                              "Plans, fees & curriculum",
                              "Upload a PDF or DOCX",
                              "Skills & career guidance",
                            ][i]
                          }
                        </small>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chat.turns.map((t) => (
                  <section className="turn" key={t.id}>
                    <div className="user bubble">
                      {t.user}
                      <small>
                        {new Date(t.at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        <CheckCheck />
                      </small>
                    </div>
                    <div className="assistant">
                      <span className="bot">
                        <North />
                      </span>
                      <div className="reply">
                        <div className="bubble">
                          {t.answer?.type === "source_conflict" && (
                            <strong className="warn">Source conflict</strong>
                          )}
                          {t.text}
                          {t.error &&
                            retry.current &&
                            t === chat.turns.at(-1) && (
                              <button onClick={() => retry.current?.()}>
                                Retry
                              </button>
                            )}
                          {review === t && chat.profile && (
                            <Review profile={chat.profile} act={send} />
                          )}
                          {latest === t && <Matches chat={chat} act={send} />}
                        </div>
                        <div className="actions meta">
                          <button
                            onClick={() => {
                              inspect(t);
                              open("Evidence & usage");
                            }}
                          >
                            <BookOpen />
                            {t.answer?.claims.length
                              ? t.answer.claims.length + " sources · "
                              : ""}
                            Receipt
                          </button>
                          {!t.error && <Rating turn={t} act={send} />}
                        </div>
                      </div>
                    </div>
                  </section>
                ))
              )}
            </div>
            <footer>
              <div className="status" role="status">
                {busy && (
                  <>
                    <span className="pulse" />
                    {busy}…
                    <button onClick={() => stop.current?.abort()}>
                      Stop waiting
                    </button>
                  </>
                )}
              </div>
              <div
                className={"composer " + (drag ? "drag" : "")}
                onDragOver={(e) => {
                  e.preventDefault();
                  hover(true);
                }}
                onDragLeave={() => hover(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  hover(false);
                  filePrompt(e.dataTransfer.files[0]);
                }}
              >
                <button
                  aria-label="Upload resume"
                  title="Upload resume"
                  onClick={pick}
                  disabled={!!busy}
                >
                  <Paperclip />
                </button>
                <textarea
                  ref={composer}
                  aria-label="Message"
                  placeholder={
                    drag
                      ? "Drop resume here"
                      : "Ask Compass anything about Alumnx…"
                  }
                  maxLength={1400}
                  rows={1}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      message(text);
                    }
                  }}
                />
                <button
                  className="primary send"
                  aria-label="Send"
                  onClick={() => message(text)}
                  disabled={!!busy || !text.trim()}
                >
                  <ArrowUp />
                </button>
              </div>
              <small>
                {fixture
                  ? "Local fixture · Fictional jobs and sample answers. No portal or AI calls."
                  : "Check citations and listing details. Guest history stays with this browser session."}
              </small>
            </footer>
          </>
        ) : (
          <div className="scroll">
            <div className="content">
              <h1>{screen}</h1>
              {screen === "Settings" ? (
                <>
                  <p>
                    Guest history is tied to this browser session. Clearing
                    storage or signing out can lose access.
                  </p>
                  <Preferences key={chat.id} chat={chat} act={send} />
                  {!fixture && (
                    <article>
                      <h3>Keep your account</h3>
                      <input
                        type="email"
                        aria-label="Email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                      <button onClick={() => link()}>Link email</button>
                      <button onClick={() => link(true)}>
                        Recover linked account
                      </button>
                      <small>
                        Recovery switches accounts. Link this guest session
                        first to keep it.
                      </small>
                    </article>
                  )}
                  <article>
                    <h3>Conversation data</h3>
                    <p>{chat.title}</p>
                    {chat.profile && (
                      <button onClick={() => open("Delete resume")}>
                        <Files />
                        Delete resume
                      </button>
                    )}
                    <button
                      className="danger"
                      onClick={() => open("Delete conversation")}
                    >
                      <Trash2 />
                      Delete conversation
                    </button>
                  </article>
                </>
              ) : screen === "Saved jobs" ? (
                <>
                  <p>
                    Saved jobs belong to a search snapshot. Choose a
                    conversation to see its current matches.
                  </p>
                  {history
                    .filter((h) => h.saved)
                    .map((h) => (
                      <button
                        className="row"
                        key={h.id}
                        onClick={() => load(h.id)}
                      >
                        {h.title} · {h.saved} saved
                      </button>
                    ))}
                  {!history.some((x) => x.saved) && (
                    <small>
                      No saved listings yet. Use the bookmark on a job.
                    </small>
                  )}
                  {chat.saved.length > 0 && (
                    <Matches chat={chat} savedOnly act={send} />
                  )}
                </>
              ) : (
                <>
                  <p>
                    {fixture ? "Fixture" : "Live"} ·{" "}
                    {screen === "Operator"
                      ? "Aggregate of latest 500 conversations"
                      : "Your latest 100 conversations"}{" "}
                    · UTC
                  </p>
                  <div className="grid">
                    {(["from", "to"] as const).map((k) => (
                      <label key={k}>
                        {k === "from" ? "From" : "Through"}
                        <input
                          type="date"
                          value={range[k]}
                          onChange={(e) => {
                            report(undefined);
                            dates({ ...range, [k]: e.target.value });
                          }}
                        />
                      </label>
                    ))}
                  </div>
                  {analytics ? (
                    <Dashboard data={analytics} open={load} fixture={fixture} />
                  ) : (
                    !error && <p>Loading activity…</p>
                  )}
                  {screen === "Operator" && operator && (
                    <article>
                      <h3>Import official overview</h3>
                      <p>
                        Choose a verified plain-text export. This activates a
                        new primary and guide version without About.
                      </p>
                      <input
                        type="file"
                        accept=".txt,.md"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f && confirm("Activate this source?"))
                            try {
                              await request("", {
                                importSource: await f.text(),
                              });
                              notify("Source activated");
                            } catch {
                              notify("Import failed. Check document.");
                            }
                        }}
                      />
                    </article>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>
      <input
        hidden
        ref={input}
        type="file"
        accept=".pdf,.docx"
        aria-label="Resume file"
        onChange={(e) => {
          filePrompt(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {drawer && (
        <Drawer title={drawer} close={() => open("")}>
          {drawer === "Navigation" ? (
            rail
          ) : drawer === "Memory" && chat ? (
            <Preferences chat={chat} act={send} />
          ) : drawer === "Review upload" ? (
            <>
              <h3>{pending?.name}</h3>
              <p>
                Upload only your own or a fictional resume. Up to 5 MB and 10
                PDF pages.
              </p>
              <p>
                {fixture
                  ? "Use fictional files here. Parsing stays local."
                  : "Relevant text is processed by Gemini. Searching shares professional information with Alumnx Jobs. Remove unnecessary personal details first. The raw upload is temporary."}
              </p>
              <button
                className="primary"
                onClick={() => send({ kind: "upload" }, pending)}
              >
                Analyze resume
              </button>
            </>
          ) : drawer.startsWith("Delete") ? (
            <>
              <p>
                This removes{" "}
                {drawer.endsWith("resume")
                  ? "the resume, its facts and derived matches"
                  : "the conversation and its evidence"}{" "}
                permanently from Compass.
              </p>
              <button
                className="danger"
                onClick={() =>
                  send({
                    kind: drawer.endsWith("resume") ? "forget" : "delete",
                  })
                }
              >
                Confirm deletion
              </button>
            </>
          ) : turn && chat ? (
            <Receipt turn={turn} chat={chat} />
          ) : null}
        </Drawer>
      )}
      <div aria-live="polite">
        {toast && (
          <div className="toast">
            {toast}
            <button onClick={() => notify("")} aria-label="Dismiss">
              <X />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
