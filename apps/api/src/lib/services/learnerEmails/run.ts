import { getPeriodKey } from "@tbe/utils/leaderboard";

import { DAILY_NUDGE_WINDOW_DAYS, LEARNER_EMAIL_RUN } from "@/lib/constants";
import {
  type DailyNudgeAudienceMember,
  getDailyNudgeAudienceFromDB,
} from "@/lib/database/queries/learnerEmailAudiences";
import type {
  LearnerEmailOutcome,
  LearnerEmailRunInput,
  LearnerEmailRunSkipReason,
  LearnerEmailRunSummary,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { resolveNextSteps } from "./nextStep";
import { readSiteSettings, sendLearnerEmail } from "./sender";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's IST day key and the DAILY keys of the previous `DAILY_NUDGE_WINDOW_DAYS` days (IST has no DST). */
export const dailyNudgeWindow = (now: Date) => ({
  todayKey: getPeriodKey("DAILY", now),
  windowKeys: Array.from({ length: DAILY_NUDGE_WINDOW_DAYS }, (_, i) =>
    getPeriodKey("DAILY", new Date(now.getTime() - (i + 1) * DAY_MS)),
  ),
});

type RunOptions = Omit<LearnerEmailRunInput, "cursor"> & {
  cursor?: string | null;
  now?: Date;
  /** Stop starting new learners after this long; at least one batch always runs. */
  timeBudgetMs?: number;
};

/**
 * One call of a Scheduled Run job: walks the audience in ascending learner id after
 * `cursor`, in pages with bounded concurrency, until the audience ends, `maxSends`
 * emails have gone out, or the time budget is spent. Re-running is safe: the
 * Delivery Ledger makes every send at-most-once.
 */
export const runLearnerEmailJob = async ({
  job,
  cursor = null,
  dryRun = false,
  maxSends = LEARNER_EMAIL_RUN.DEFAULT_MAX_SENDS,
  now = new Date(),
  timeBudgetMs = LEARNER_EMAIL_RUN.TIME_BUDGET_MS,
}: RunOptions): Promise<LearnerEmailRunSummary> => {
  const startedAt = Date.now();
  const summary: LearnerEmailRunSummary = {
    job,
    dryRun,
    switchedOff: false,
    processed: 0,
    sent: 0,
    failed: 0,
    skipped: {},
    cursor,
    done: false,
  };
  const skip = (reason: LearnerEmailRunSkipReason) => {
    summary.skipped[reason] = (summary.skipped[reason] ?? 0) + 1;
  };
  const tally = (outcome: LearnerEmailOutcome) => {
    if (outcome.status === "SENT" || outcome.status === "DRY_RUN") {
      summary.sent += 1;
    } else if (outcome.status === "FAILED") {
      summary.failed += 1;
    } else {
      skip(outcome.reason);
    }
  };

  const settings = await readSiteSettings();
  if (!dryRun && !settings.dailyNudges) {
    return { ...summary, switchedOff: true, done: true };
  }

  const { todayKey, windowKeys } = dailyNudgeWindow(now);
  const { data: audience, error } = await getDailyNudgeAudienceFromDB({
    windowKeys,
    todayKey,
    afterUserId: cursor,
  });
  if (error || !audience) throw new Error(error || "Audience unavailable");

  const nudge = async (
    member: DailyNudgeAudienceMember,
    nextSteps: Awaited<ReturnType<typeof resolveNextSteps>>,
  ) => {
    const nextStep = nextSteps.get(member.userId);
    if (!nextStep) return skip("NO_NEXT_STEP");
    tally(
      await sendLearnerEmail({
        kind: "DAILY_NUDGE",
        userId: member.userId,
        context: {
          dayKey: todayKey,
          daysLearned: member.daysLearned,
          nextStep,
        },
        now,
        dryRun,
        settings,
      }),
    );
  };

  let index = 0;
  pages: while (index < audience.length) {
    const page = audience.slice(index, index + LEARNER_EMAIL_RUN.PAGE_SIZE);
    const nextSteps = await resolveNextSteps(page.map((m) => m.userId));

    for (let i = 0; i < page.length;) {
      if (summary.sent >= maxSends) break pages;
      if (summary.processed > 0 && Date.now() - startedAt >= timeBudgetMs) {
        break pages;
      }
      const batch = page.slice(
        i,
        i + Math.min(LEARNER_EMAIL_RUN.CONCURRENCY, maxSends - summary.sent),
      );
      await Promise.all(batch.map((member) => nudge(member, nextSteps)));
      summary.processed += batch.length;
      summary.cursor = batch[batch.length - 1]!.userId;
      i += batch.length;
      index += batch.length;
    }
  }

  summary.done = index >= audience.length;
  logger.info("Learner email run", { ...summary });
  return summary;
};
