import { getPeriodKey } from "@tbe/utils/leaderboard";

import {
  COMMUNITY_INVITE_WINDOW_DAYS,
  DAILY_NUDGE_WINDOW_DAYS,
  LEARNER_EMAIL_RUN,
} from "@/lib/constants";
import {
  getCommunityInvitePageFromDB,
  getDailyNudgeAudienceFromDB,
} from "@/lib/database/queries/learnerEmailAudiences";
import { getCompletionRetryPageFromDB } from "@/lib/database/queries/learnerEmails";
import type {
  LearnerEmailOutcome,
  LearnerEmailRunInput,
  LearnerEmailRunSkipReason,
  LearnerEmailRunSummary,
} from "@/lib/interfaces";
import { logger } from "@/lib/utils/logger";

import { LEARNER_EMAIL_CATALOG } from "./catalog";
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
  const kind = job === "RETRY_FAILED" ? "COMPLETION_EMAIL" : job;
  if (!dryRun && !settings[LEARNER_EMAIL_CATALOG[kind].siteSetting]) {
    return { ...summary, switchedOff: true, done: true };
  }

  const processPage = async <T>(
    page: T[],
    id: (row: T) => string,
    processRow: (row: T) => Promise<void>,
  ) => {
    for (let i = 0; i < page.length;) {
      const batch = page.slice(
        i,
        i + Math.min(LEARNER_EMAIL_RUN.CONCURRENCY, maxSends - summary.sent),
      );
      await Promise.all(batch.map(processRow));
      summary.processed += batch.length;
      summary.cursor = id(batch[batch.length - 1]!);
      i += batch.length;
      if (summary.sent >= maxSends || Date.now() - startedAt >= timeBudgetMs)
        return false;
    }
    return true;
  };

  const options = { now, dryRun, settings };
  const { PAGE_SIZE } = LEARNER_EMAIL_RUN;
  if (job === "RETRY_FAILED") {
    while (!summary.done) {
      const { data, error } = await getCompletionRetryPageFromDB(
        now,
        summary.cursor,
      );
      if (error || !data) throw new Error(error || "Retry page unavailable");
      const complete = await processPage(
        data,
        (row) => String(row._id),
        async (row) => {
          tally(
            await sendLearnerEmail({
              ...options,
              kind: "COMPLETION_EMAIL",
              userId: String(row.userId),
              context: row.context,
              retry: { id: String(row._id), attempts: row.attempts },
            }),
          );
        },
      );
      if (!complete) break;
      summary.done = data.length < PAGE_SIZE;
    }
  } else if (job === "COMMUNITY_INVITE") {
    const since = new Date(
      now.getTime() - COMMUNITY_INVITE_WINDOW_DAYS * DAY_MS,
    );
    const firstDay = getPeriodKey("DAILY", new Date(since.getTime() + DAY_MS));
    const today = getPeriodKey("DAILY", now);
    const weekKey = getPeriodKey("WEEKLY", now);
    while (!summary.done) {
      const { data, error } = await getCommunityInvitePageFromDB(
        since,
        firstDay,
        today,
        summary.cursor,
      );
      if (error || !data) throw new Error(error || "Audience unavailable");
      const complete = await processPage(
        data,
        (row) => row.userId,
        async ({ userId, inviteNumber }) => {
          tally(
            await sendLearnerEmail({
              ...options,
              kind: job,
              userId,
              context: { weekKey, inviteNumber },
            }),
          );
        },
      );
      if (!complete) break;
      summary.done = data.length < PAGE_SIZE;
    }
  } else {
    const { todayKey, windowKeys } = dailyNudgeWindow(now);
    const { data: audience, error } = await getDailyNudgeAudienceFromDB({
      windowKeys,
      todayKey,
      afterUserId: cursor,
    });
    if (error || !audience) throw new Error(error || "Audience unavailable");
    summary.done = true;
    for (let index = 0; index < audience.length; index += PAGE_SIZE) {
      const page = audience.slice(index, index + PAGE_SIZE);
      const nextSteps = await resolveNextSteps(page.map((m) => m.userId));
      summary.done = await processPage(
        page,
        (row) => row.userId,
        async ({ userId, daysLearned }) => {
          const nextStep = nextSteps.get(userId);
          if (!nextStep) return skip("NO_NEXT_STEP");
          tally(
            await sendLearnerEmail({
              ...options,
              kind: job,
              userId,
              context: { dayKey: todayKey, daysLearned, nextStep },
            }),
          );
        },
      );
      if (!summary.done) break;
    }
  }

  logger.info("Learner email run", { ...summary });
  return summary;
};
