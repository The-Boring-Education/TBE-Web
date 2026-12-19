import type { EmailPreferences } from "@tbe/types";
import { z } from "zod";

/** PATCH body: a non-empty subset of the four Email Preferences, booleans only, no unknown keys. */
export const emailPreferencesUpdateSchema: z.ZodType<
  Partial<EmailPreferences>
> = z
  .object({
    completionEmails: z.boolean(),
    dailyNudges: z.boolean(),
    communityInvites: z.boolean(),
    leaderboardEmails: z.boolean(),
  })
  .partial()
  .strict()
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Provide at least one email preference",
  });

export const emailPreferencesValidationMessage = (error: z.ZodError): string =>
  error.issues[0]?.message || "Invalid email preferences";
