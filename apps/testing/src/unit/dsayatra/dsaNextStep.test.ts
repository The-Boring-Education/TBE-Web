import { resolveDsaNextStep } from "@tbe/utils";
import { describe, expect, it } from "vitest";

const topic = (
  name: string,
  over: Partial<{
    count: number;
    solved: number;
    accessibleCount: number;
    accessibleSolved: number;
  }> = {},
) => ({
  topic: name,
  count: 10,
  solved: 0,
  accessibleCount: 3,
  accessibleSolved: 0,
  ...over,
});

const q = (id: string, isLocked = false) => ({ id, name: `Q ${id}`, isLocked });

describe("resolveDsaNextStep", () => {
  it("starts a new learner on the first unlocked question of the first topic", () => {
    const step = resolveDsaNextStep({
      topics: [topic("ARRAY"), topic("STRING")],
      nextTopicQuestions: [q("a1"), q("a2")],
      completedIds: [],
    });
    expect(step).toEqual({
      kind: "QUESTION",
      topic: "ARRAY",
      question: q("a1"),
      isFirst: true,
    });
  });

  it("skips solved and locked questions and moves past finished topics", () => {
    const step = resolveDsaNextStep({
      topics: [
        topic("ARRAY", { solved: 3, accessibleSolved: 3 }),
        topic("STRING", { solved: 1, accessibleSolved: 1 }),
      ],
      nextTopicQuestions: [q("s1"), q("s2", true), q("s3")],
      completedIds: ["s1", "a1"],
    });
    expect(step).toMatchObject({
      kind: "QUESTION",
      topic: "STRING",
      question: { id: "s3" },
      isFirst: false,
    });
  });

  it("falls back to the topic when its question list has nothing left to open", () => {
    const step = resolveDsaNextStep({
      topics: [topic("ARRAY", { solved: 2, accessibleSolved: 2 })],
      nextTopicQuestions: [q("a1"), q("a2"), q("a3", true)],
      completedIds: ["a1", "a2"],
    });
    expect(step).toEqual({ kind: "TOPIC", topic: "ARRAY" });
  });

  it("offers Lifetime Access once every free question is solved", () => {
    const step = resolveDsaNextStep({
      topics: [
        topic("ARRAY", { solved: 3, accessibleSolved: 3 }),
        topic("BFS", { count: 4, accessibleCount: 0 }),
      ],
      nextTopicQuestions: [],
      completedIds: ["a1", "a2", "a3"],
    });
    expect(step).toEqual({ kind: "FREE_DONE", lockedCount: 11 });
  });

  it("marks the sheet complete when nothing is locked or unsolved", () => {
    const step = resolveDsaNextStep({
      topics: [topic("ARRAY", { count: 3, solved: 3, accessibleSolved: 3 })],
      nextTopicQuestions: [],
      completedIds: ["a1", "a2", "a3"],
    });
    expect(step).toEqual({ kind: "COMPLETE" });
  });
});
