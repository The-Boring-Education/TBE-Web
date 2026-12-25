"use client";

import { PreferenceToggle } from "@tbe/gamification";
import { useEmailPreferences } from "@tbe/hooks";
import type { EmailPreferenceKey } from "@tbe/types";

interface EmailPreferencesSettingsProps {
  isDark?: boolean;
}

const EMAIL_PREFERENCE_ROWS: {
  key: EmailPreferenceKey;
  label: string;
  description: string;
}[] = [
  {
    key: "completionEmails",
    label: "Completion Emails",
    description: "A note when you finish a course or interview sheet.",
  },
  {
    key: "dailyNudges",
    label: "Daily Nudges",
    description:
      "An evening reminder with your next step, only on days you haven't learned yet.",
  },
  {
    key: "communityInvites",
    label: "Community Invites",
    description: "An invite to the TBE WhatsApp community, at most 4.",
  },
  {
    key: "leaderboardEmails",
    label: "Leaderboard emails",
    description:
      "A short note when you finish in the top of a daily, weekly or monthly leaderboard.",
  },
];

/** Profile-settings block for every Email Preference. */
const EmailPreferencesSettings = ({
  isDark = false,
}: EmailPreferencesSettingsProps) => {
  const { preferences, loading, updatePreferences, updating } =
    useEmailPreferences();

  if (loading || !preferences) return null;

  return (
    <section
      className={`rounded-xl border p-4 ${
        isDark ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"
      }`}
    >
      <h3
        className={`text-base font-bold ${isDark ? "text-white" : "text-gray-900"}`}
      >
        Email preferences
      </h3>
      <div
        className={`divide-y ${isDark ? "divide-white/10" : "divide-gray-100"}`}
      >
        {EMAIL_PREFERENCE_ROWS.map(({ key, label, description }) => (
          <PreferenceToggle
            key={key}
            checked={preferences[key]}
            description={description}
            disabled={updating}
            isDark={isDark}
            label={label}
            onChange={(next) =>
              void updatePreferences({ [key]: next }).catch(() => undefined)
            }
          />
        ))}
      </div>
    </section>
  );
};

export default EmailPreferencesSettings;
