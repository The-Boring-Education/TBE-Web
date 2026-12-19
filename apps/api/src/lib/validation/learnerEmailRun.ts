import { z } from "zod";

import { LEARNER_EMAIL_JOBS } from "@/lib/constants";
import type { LearnerEmailJob, LearnerEmailRunInput } from "@/lib/interfaces";

export const learnerEmailRunSchema: z.ZodType<LearnerEmailRunInput> = z
  .object({
    job: z.enum(LEARNER_EMAIL_JOBS as [LearnerEmailJob, ...LearnerEmailJob[]], {
      errorMap: () => ({ message: "Unknown or not yet shipped job" }),
    }),
    cursor: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "cursor must be a learner or delivery id")
      .optional(),
    dryRun: z.boolean().optional(),
    maxSends: z.number().int().positive().optional(),
  })
  .strict();

export const learnerEmailRunValidationMessage = (error: z.ZodError): string =>
  error.issues[0]?.message || "Invalid run request";
