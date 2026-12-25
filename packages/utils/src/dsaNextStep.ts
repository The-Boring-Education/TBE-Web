export interface DsaTopicProgress {
  topic: string;
  count: number;
  solved: number;
  accessibleCount: number;
  accessibleSolved: number;
}

export interface DsaNextStepQuestion {
  id?: string | number;
  _id?: string;
  name: string;
  isLocked?: boolean;
}

export type DsaNextStep<Q extends DsaNextStepQuestion = DsaNextStepQuestion> =
  | { kind: "QUESTION"; topic: string; question: Q; isFirst: boolean }
  | { kind: "TOPIC"; topic: string }
  | { kind: "FREE_DONE"; lockedCount: number }
  | { kind: "COMPLETE" };

/** First topic, in syllabus order, that still has an unsolved question the learner can open. */
export const findDsaNextTopic = (topics: DsaTopicProgress[]): string | null =>
  topics.find((t) => t.accessibleSolved < t.accessibleCount)?.topic ?? null;

/**
 * Decides what the dashboard should offer next. `nextTopicQuestions` are the
 * questions of `findDsaNextTopic(topics)` in sheet order.
 */
export const resolveDsaNextStep = <Q extends DsaNextStepQuestion>({
  topics,
  nextTopicQuestions,
  completedIds,
}: {
  topics: DsaTopicProgress[];
  nextTopicQuestions: Q[];
  completedIds: (string | number)[];
}): DsaNextStep<Q> => {
  const topic = findDsaNextTopic(topics);

  if (topic) {
    const completed = new Set(completedIds.map(String));
    const question = nextTopicQuestions.find(
      (q) => !q.isLocked && !completed.has(String(q.id ?? q._id ?? q.name)),
    );
    if (!question) return { kind: "TOPIC", topic };
    const isFirst = completed.size === 0 && topics.every((t) => t.solved === 0);
    return { kind: "QUESTION", topic, question, isFirst };
  }

  const lockedCount = topics.reduce(
    (sum, t) => sum + Math.max(0, t.count - t.accessibleCount),
    0,
  );
  return lockedCount > 0
    ? { kind: "FREE_DONE", lockedCount }
    : { kind: "COMPLETE" };
};
