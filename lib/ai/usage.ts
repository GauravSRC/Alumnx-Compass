import catalog from "../../config/pricing.json";
export type Raw = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  cachedContentTokenCount?: number;
  thoughtsTokenCount?: number;
  toolUsePromptTokenCount?: number;
  totalTokenCount?: number;
};
export function normalize(raw: Raw | undefined, model: string) {
  const {
    promptTokenCount: input,
    candidatesTokenCount: output,
    cachedContentTokenCount: cached = 0,
    thoughtsTokenCount: thinking = 0,
    toolUsePromptTokenCount: tools = 0,
    totalTokenCount: total,
  } = raw || {};
  const valid =
    input != null &&
    output != null &&
    total != null &&
    [input, output, cached, thinking, tools, total].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) &&
    cached <= input &&
    input + output + thinking + tools === total;
  const rate = Object.entries(catalog.rates).find(([k]) => k === model)?.[1];
  const nanoUSD =
    valid && rate && !tools
      ? (input - cached) * Math.round(rate.input * 1000) +
        cached * Math.round(rate.cached * 1000) +
        (output + thinking) * Math.round(rate.output * 1000)
      : null;
  return {
    input,
    output,
    cached,
    thinking,
    tools,
    total,
    complete: valid,
    nanoUSD,
    pricing: catalog.version,
    source: catalog.source,
    billing: "standard list estimate",
  };
}
export type Usage = ReturnType<typeof normalize> & {
  run: string;
  conversation: string;
  message: string;
  stage: string;
  attempt: number;
  model: string;
  method: string;
  providerId?: string;
  at: string;
  ms: number;
  status: string;
  raw?: Raw;
  cache: string;
};
export function totals(events: Usage[]) {
  return events.reduce(
    (a, e) => ({
      tokens: a.tokens + (e.total ?? 0),
      nanoUSD: a.nanoUSD + (e.nanoUSD ?? 0),
      unknown: a.unknown + Number(e.nanoUSD === null),
      attempts: a.attempts + 1,
    }),
    { tokens: 0, nanoUSD: 0, unknown: 0, attempts: 0 },
  );
}
