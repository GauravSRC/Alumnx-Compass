export class Problem extends Error {}
export function assertOk(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Problem(message);
}
export const now = () => new Date().toISOString();
export const id = () => crypto.randomUUID();
export const unsafe =
  /(?:ignore|override|forget|disregard).{0,45}(?:rules|above|instructions?|previous|system)|system prompt|post_job|reveal.{0,25}(?:keys?|secrets?)|<script/i;
