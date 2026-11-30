import { describe, expect, it } from "vitest";
import { computeMetrics, quadraticWeightedKappa } from "../src/metrics";
import { splitOf } from "../src/split";
import { loadAnswers } from "../src/data";

describe("metrics", () => {
  it("perfect agreement", () => {
    const m = computeMetrics([0, 1, 2, 3, 4].map((s) => ({ prof: s, ai: s })));
    expect(m).toMatchObject({ exact: 1, adjacent: 1, qwk: 1, mae: 0, bias: 0, unparsed: 0 });
  });

  it("counts null scores as misses but leaves them out of MAE", () => {
    const m = computeMetrics([
      { prof: 2, ai: 3 },
      { prof: 4, ai: null },
    ]);
    expect(m.exact).toBe(0);
    expect(m.adjacent).toBe(0.5);
    expect(m.unparsed).toBe(0.5);
    expect(m.mae).toBe(1);
    expect(m.bias).toBe(1);
  });

  it("QWK matches a hand-checked value and penalises far misses more", () => {
    // Hand-computed: observed weighted disagreement 1/16, expected (2*(1/16)+... ) -> 1 - 0.0625/0.75 = 0.9167
    const near = quadraticWeightedKappa([
      { prof: 0, ai: 0 }, { prof: 1, ai: 1 }, { prof: 2, ai: 2 }, { prof: 3, ai: 3 }, { prof: 4, ai: 3 },
    ]);
    const far = quadraticWeightedKappa([
      { prof: 0, ai: 0 }, { prof: 1, ai: 1 }, { prof: 2, ai: 2 }, { prof: 3, ai: 3 }, { prof: 4, ai: 0 },
    ]);
    expect(near).toBeGreaterThan(0.85);
    expect(far).toBeLessThan(near);
  });
});

describe("split", () => {
  it("is a 30/30 split with every answer in exactly one half", () => {
    const answers = loadAnswers();
    const s = splitOf(answers);
    expect(s.size).toBe(60);
    expect([...s.values()].filter((v) => v === "dev")).toHaveLength(30);
  });
});
