"use client";

import useLeaderboardPreferences from "../useLeaderboardPreferences";
import PreferenceToggle from "./PreferenceToggle";

/** Profile-settings block for Leaderboard Visibility (leaderboard emails live in Email preferences). */
const LeaderboardSettings = ({ isDark = false }: { isDark?: boolean }) => {
  const { preferences, loading, updatePreferences, updating } =
    useLeaderboardPreferences();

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
        Leaderboard
      </h3>
      <div
        className={`divide-y ${isDark ? "divide-white/10" : "divide-gray-100"}`}
      >
        <PreferenceToggle
          checked={preferences.visible && !preferences.excluded}
          description={
            preferences.excluded
              ? "Your account has been removed from leaderboards by the TBE team."
              : "Others can see your name, photo and points. You always see your own rank."
          }
          disabled={updating || preferences.excluded}
          isDark={isDark}
          label="Show me on leaderboards"
          onChange={(visible) => void updatePreferences({ visible })}
        />
      </div>
    </section>
  );
};

export default LeaderboardSettings;
