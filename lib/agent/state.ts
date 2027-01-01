import { z } from "zod";
import { preference, empty, type Candidate, type Pref } from "../matching/rank";
import type { Answer } from "../kb/answer";
import type { Profile } from "../resumes/profile";
import type { Step } from "../ai/gemini";
import type { Usage } from "../ai/usage";
import { now } from "../common";
export const ratings = ["Happy", "Neutral", "Not happy"] as const;
export const categories = [
  "Programs",
  "Fees",
  "Schedule / cohorts",
  "Founder / company",
  "Career guidance",
  "Resume / jobs",
  "Comparisons",
  "Unsupported topic",
  "Other",
] as const;
export const sentiment = z.object({
  tone: z.enum(["Positive", "Neutral", "Negative"]),
  uncertain: z.boolean(),
  evidence: z.string().max(150),
});
export const action = z
  .object({
    kind: z.enum([
      "chat",
      "upload",
      "search",
      "preferences",
      "correct",
      "feedback",
      "save",
      "delete",
      "forget",
    ]),
    conversation: z.uuid(),
    key: z.uuid(),
    text: z.string().trim().max(1400).optional(),
    object: z
      .string()
      .regex(/^[0-9a-f-]{36}\.(pdf|docx)$/)
      .optional(),
    pref: preference.optional(),
    target: z.string().max(60).optional(),
    rating: z.enum(ratings).optional(),
    remove: z.array(z.uuid()).max(120).optional(),
    saved: z.boolean().optional(),
  })
  .strict();
export type Action = z.infer<typeof action>;
export type Turn = {
  id: string;
  key: string;
  user: string;
  text: string;
  at: string;
  kind: Action["kind"];
  category: (typeof categories)[number];
  answer?: Answer;
  profile?: string;
  search?: string;
  steps: Step[];
  usage: Usage[];
  error?: boolean;
  tone?: z.infer<typeof sentiment> & { model: string; scope: string };
  rating?: (typeof ratings)[number];
  rated?: string;
};
export type Search = {
  id: string;
  profile: string;
  at: string;
  config: string;
  keyword?: string;
  pool: Candidate[];
  duplicates: number;
  invalid: number;
  preferences: Pref;
  previous: string[];
  changed?: string;
};
export type Chat = {
  id: string;
  title: string;
  updated: string;
  turns: Turn[];
  profile?: Profile;
  search?: Search;
  saved: string[];
  prefs: Pref;
  changes: { at: string; value: Pref; message: string }[];
  done: string[];
};
export function fresh(id: string): Chat {
  return {
    id,
    title: "New conversation",
    updated: now(),
    turns: [],
    prefs: empty,
    changes: [],
    saved: [],
    done: [],
  };
}
export type Index = {
  id: string;
  title: string;
  updated: string;
  saved: number;
};
export const index = (c: Chat): Index => ({
  id: c.id,
  title: c.title,
  updated: c.updated,
  saved: c.saved.length,
});
