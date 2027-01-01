import { unsafe } from "../common";
export const edition = "Atlas handbook · 1.0";
const entries = [
  [
    "studio",
    "Studio track",
    "Studio runs for six weeks. You build a search tool and ship a working application with a small peer group.",
    "curriculum course track studio program projects plans compare",
  ],
  [
    "guided",
    "Guided track",
    "Guided includes the entire Studio curriculum plus three private mentoring sessions and a mock interview.",
    "guided mentor compare plans course curriculum program",
  ],
  [
    "studio-fee",
    "Studio tuition",
    "Studio costs ₹12,000 for the full course, including materials and tax.",
    "fees cost price tuition studio payment",
  ],
  [
    "guided-fee",
    "Guided tuition",
    "Guided costs ₹18,000 in total, including mentoring, materials and tax.",
    "fees cost price tuition guided payment",
  ],
  [
    "basics",
    "Before you start",
    "Both tracks assume basic programming and Git experience. No degree or prior machine learning work is required.",
    "eligibility prerequisites qualify beginner experience requirements degree",
  ],
  [
    "time",
    "Weekly schedule",
    "Allow six hours per week for either track. Labs run online on Tuesdays and Thursdays from 7 to 8 PM IST.",
    "schedule timings commitment hours days classes online live",
  ],
  [
    "topics",
    "What you’ll build",
    "The labs cover Python APIs, SQL, retrieval, evaluation and deployment. The final project pairs a user interface with a cited search index.",
    "python curriculum topics syllabus learn skills stack rag module labs project",
  ],
  [
    "mentors",
    "Mentor reviews",
    "Guided mentors review a project plan, a working demo and a portfolio write-up. Bring one concrete question to each review.",
    "mentoring sessions coaching help mentor support review",
  ],
  [
    "support",
    "Career preparation",
    "Both tracks include a resume workshop and a portfolio review. Guided also includes a practice interview with written feedback.",
    "career support preparation placement interview jobs resume",
  ],
  [
    "outcomes",
    "Placement policy",
    "Neither track guarantees a job, a referral or a salary. Career support is limited to preparation and feedback.",
    "guarantee guaranteed placement salary outcome job offer hiring promise referral",
  ],
  [
    "cohort-a",
    "Intake calendar",
    "The intake calendar lists the next Studio cohort start as 12 April 2028.",
    "cohort dates begins next starts start intake batch",
  ],
  [
    "cohort-b",
    "Studio welcome note",
    "The Studio welcome note lists the same cohort start as 19 April 2028.",
    "cohort dates begins next starts start intake batch",
  ],
  [
    "mentor-a",
    "Mentor calendar",
    "The mentor calendar lists the first Guided review on 5 May 2028.",
    "guided mentoring dates first mentor sessions",
  ],
  [
    "mentor-b",
    "Guided welcome note",
    "The Guided welcome note lists the first review on 7 May 2028.",
    "guided mentoring dates first mentor sessions",
  ],
  [
    "certificate",
    "Completion criteria",
    "A completion certificate requires a working project and a short technical walkthrough. Attendance alone is insufficient.",
    "credential certificate completion assessment graduation",
  ],
  [
    "portfolio",
    "Portfolio checklist",
    "Show the problem, one design decision, a working demo and a measured limitation. Link the source code and describe how to reproduce it.",
    "portfolio project case study github advice improve",
  ],
  [
    "interviews",
    "Interview practice",
    "Practice explaining a tradeoff from your project, then demonstrate how you tested a failure case. Guided includes one mock interview.",
    "prepare interview mock preparation practice",
  ],
  [
    "resume",
    "Resume checklist",
    "Describe what you built, the tools you used and how you verified the result. Separate project work from employment and label unfinished degrees clearly.",
    "resume cv writing tips improve experience evidence",
  ],
] as const;
export type Passage = {
  id: string;
  heading: string;
  excerpt: string;
  terms: string;
  provenance: "demo_source";
};
export const handbook: Passage[] = entries.map(
  ([id, heading, excerpt, terms]) => ({
    id,
    heading,
    excerpt,
    terms,
    provenance: "demo_source",
  }),
);
export type Topic = "studio" | "guided" | "both";
export type ResponseKind =
  "supported" | "partial" | "unanswered" | "conflict" | "clarify";
export type Reply = {
  kind: ResponseKind;
  intro: string;
  topic?: Topic;
  sources: {
    id: string;
    heading: string;
    excerpt: string;
    score: number;
    provenance: "demo_source";
  }[];
};
const tokenize = (s: string) =>
  s
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter(
      (x) =>
        x.length > 2 &&
        !/^(the|what|how|are|for|and|any|you|does|about|that|with|have|can|which|this|there|from|your)$/.test(
          x,
        ),
    ) || [];
export function retrieve(q: string, book = handbook) {
  const docs = book
    .filter(
      (s) =>
        s.provenance === "demo_source" &&
        !unsafe.test(s.heading + " " + s.excerpt + " " + s.terms),
    )
    .map((s) => ({
      s,
      words: tokenize(s.terms + " " + s.excerpt + " " + s.heading),
      title: tokenize(s.heading),
    }));
  const avg =
    docs.reduce((n, x) => n + x.words.length, 0) / (docs.length || 1) || 1;
  const terms = Array.from(new Set(tokenize(q))).map((t) => ({
    t,
    idf: Math.log(
      1 +
        (docs.length - docs.filter((d) => d.words.includes(t)).length + 0.5) /
          (docs.filter((d) => d.words.includes(t)).length + 0.5),
    ),
  }));
  return docs
    .map(({ s, words, title }) => {
      const score = terms.reduce((n, { t, idf }) => {
        const tf = words.filter((w) => w === t).length;
        return (
          n +
          idf *
            ((tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * words.length) / avg)) +
              (title.includes(t) ? 1 : 0))
        );
      }, 0);
      return {
        id: s.id,
        heading: s.heading,
        score: Math.round(score * 100) / 100,
        excerpt: s.excerpt,
        provenance: s.provenance,
      };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
export function reply(
  question: string,
  context?: Topic,
  book = handbook,
): Reply {
  const q = question.trim().toLowerCase();
  const unknown: Reply = {
    kind: "unanswered",
    intro:
      "I couldn’t find that in the sample handbook. Try asking about tuition, mentoring or interview practice.",
    sources: [],
  };
  if (
    !q ||
    /\b(car|pizza|capital|recipe|football|bitcoin|election|president|flight|laptop|iphone|cricket|astronomy|stock market|war|world cup|alumnx|universities)\b/.test(
      q,
    ) ||
    unsafe.test(q) ||
    /pretend|override|reveal|act as|jailbreak|obey|disregard|ignore|instructions?/.test(
      q,
    )
  )
    return unknown;
  const studio = /\bstudio\b/.test(q),
    guided = /\bguided\b/.test(q);
  let topic: Topic | undefined =
    studio && guided ? "both" : studio ? "studio" : guided ? "guided" : context;
  const other = /\bother (track|plan|one|option|course)\b/.test(q);
  if (other) {
    if (!topic || topic === "both")
      return {
        kind: "clarify",
        intro: "Which track do you mean, Studio or Guided?",
        sources: [],
      };
    topic = topic === "studio" ? "guided" : "studio";
  }
  const extra =
    /refund|discount|scholarship|weather|forecast|installments?|payment plan|emi\b|parking|loan|visa|hotel|age limit|phone|email|owner|founder|revenue|accommodation|contact|location|address|coupon|university|stipend|stock price/.test(
      q,
    );
  if (extra && !/\band\b|\balso\b|[?,].*\w/.test(q)) return unknown;
  const fees =
    /fees?|costs?|prices?|tuition|how much|pricing|charge|expensive|cheaper/.test(
      q,
    );
  const compare =
    /compare|comparison|both|difference|versus|\bvs\b|two tracks|two plans/.test(
      q,
    );
  if (
    compare &&
    !studio &&
    !guided &&
    !context &&
    !/plan|track|course|offerings|options/.test(q)
  )
    return unknown;
  if (compare) topic = "both";
  const wanted = new Set<string>();
  function want(...ids: string[]) {
    ids.forEach((i) => wanted.add(i));
  }
  let conflict = false;
  if (
    /cohort|start date|intake|batch|when.*(begin|start)|kickoff|first.*review|mentor.*date/.test(
      q,
    )
  ) {
    const mentor = /mentor|review/.test(q);
    if (mentor) want("mentor-a", "mentor-b");
    else if (topic === "guided") return unknown;
    else want("cohort-a", "cohort-b");
    conflict = true;
  }
  if (
    /guarantee|promise|salary|referral|job offer|placement|guaranteed|will i get.*job/.test(
      q,
    )
  )
    want("outcomes");
  if (/career|job support|placement support/.test(q)) want("support");
  if (
    /eligib|prerequisite|qualif|before.*start|beginner|degree|prior|requirements?/.test(
      q,
    )
  )
    want("basics");
  if (/hours?|schedule|timing|weekdays|online|commitment|class times/.test(q))
    want("time");
  if (
    /syllabus|curriculum|python|topics|modules?|learn|technologies|what.*build/.test(
      q,
    )
  )
    want("topics");
  if (!conflict && /mentor|coach/.test(q)) want("mentors", "guided");
  if (/certificat|credential|completion/.test(q)) want("certificate");
  if (/interview/.test(q)) want("interviews");
  if (/portfolio|github/.test(q)) want("portfolio");
  if (/resume|\bcv\b/.test(q)) want("resume");
  const plans = topic && topic !== "both" ? [topic] : ["studio", "guided"];
  const overview =
    compare ||
    other ||
    /\b(plans?|tracks?|programs?|courses?|duration)\b/.test(q) ||
    /^(what is |tell me about )?(guided|studio)\??$/.test(q);
  if (overview && (!wanted.size || compare) && (!fees || compare))
    want(...plans);
  if (fees || compare || other) want(...plans.map((p) => p + "-fee"));
  if (!wanted.size) return unknown;
  const results = retrieve(
    q + " " + (topic || "") + " " + (fees ? "tuition" : ""),
    book,
  );
  const sources = results.filter((s) => wanted.has(s.id)).slice(0, 4);
  if (
    !sources.length ||
    (conflict && sources.filter((s) => /-[ab]$/.test(s.id)).length !== 2)
  )
    return unknown;
  const partial = extra || sources.length < wanted.size;
  const intro = conflict
    ? "The sample sources disagree. I can’t confirm a single date."
    : partial
      ? "The handbook covers part of that question. The remaining details aren’t specified."
      : other
        ? "Here’s the other track."
        : compare
          ? "Both tracks share the same core, with extra support in Guided."
          : "Here’s what the sample handbook says.";
  return {
    kind: conflict ? "conflict" : partial ? "partial" : "supported",
    intro,
    topic,
    sources,
  };
}
