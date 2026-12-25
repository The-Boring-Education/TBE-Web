import { waitUntil } from "@vercel/functions";

import { logger } from "@/lib/utils/logger";

// Vercel freezes a function once its response is sent, so un-awaited work (an email send)
// stalls mid-request and times out on the next invocation. waitUntil keeps it alive until done.
export const runAfterResponse = (task: Promise<unknown>): void => {
  waitUntil(
    task.catch((error) => {
      logger.error("Background task failed after response", {
        error: error instanceof Error ? error.message : String(error),
      });
    }),
  );
};
