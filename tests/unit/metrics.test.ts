import { test, expect } from "vitest";
import { metric } from "../../scripts/eval";
import { judge } from "../../scripts/judge";
test("partial pools remain unjudged and short lists keep the denominator", () => {
  const ranking = { original: [0, 1], overlap: [0, 1], evidence: [1, 0] };
  const labels = [
    { key: "x", grade: null },
    { key: "y", grade: 3 },
  ];
  const partial = judge(["x", "y"], ranking, labels);
  expect(partial.coverage).toBe(0.5);
  expect(partial.methods).toBeNull();
  const complete = judge(["x", "y"], ranking, [
    { key: "x", grade: 0 },
    labels[1],
  ]);
  expect(complete.methods?.[2]).toMatchObject({
    ndcg5: 1,
    p3: 1 / 3,
    returned: 2,
    small: true,
  });
  expect(metric([0, 0], [1, 0]).ndcg5).toBeNull();
  expect(() => judge(["x", "y"], ranking, [labels[0], labels[0]])).toThrow();
});
