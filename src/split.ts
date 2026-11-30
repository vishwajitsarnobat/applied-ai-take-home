import type { StudentAnswer } from "./data";

// Fixed dev / held-out split, stratified by question and professor score.
// Within each (question, score) group, answers sorted by id alternate dev, test, dev, ...
// The starting side flips from group to group so the two halves stay about the same size.
// We tune prompts only on "dev" and report final numbers on "test".
export function splitOf(answers: StudentAnswer[]): Map<string, "dev" | "test"> {
  const groups = new Map<string, StudentAnswer[]>();
  for (const a of answers) {
    const key = `${a.questionId}:${a.professorScore}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  const out = new Map<string, "dev" | "test">();
  let startWithDev = true;
  for (const key of [...groups.keys()].sort()) {
    const group = groups.get(key)!.sort((x, y) => x.id.localeCompare(y.id));
    group.forEach((a, i) => out.set(a.id, (i % 2 === 0) === startWithDev ? "dev" : "test"));
    if (group.length % 2 === 1) startWithDev = !startWithDev;
  }
  return out;
}

// Professor scores that look inconsistent with data/rubric.md. We don't edit the data;
// the report shows metrics with and without these so a reader can judge.
export const SUSPECT_LABELS: Record<string, string> = {
  a08: "scored 1, but covers stack overflow, a non-recursing base case, and moving toward it (rubric 4)",
  a11: 'scored 4, but "they use less memory than arrays" is wrong (each node stores a pointer) and gives no real reason',
  a21: 'scored 4, but "it crashes" has no stack overflow and no fix (rubric 1 at best)',
};
