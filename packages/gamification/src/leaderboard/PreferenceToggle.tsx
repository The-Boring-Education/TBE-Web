"use client";

import type { PreferenceToggleProps } from "../types";

/** One labelled checkbox row in a profile settings block (Leaderboard, Email preferences). */
const PreferenceToggle = ({
  checked,
  disabled,
  label,
  description,
  isDark,
  onChange,
}: PreferenceToggleProps) => (
  <label className="flex items-start justify-between gap-4 py-3">
    <span>
      <span
        className={`block text-sm font-semibold ${isDark ? "text-white" : "text-gray-900"}`}
      >
        {label}
      </span>
      <span
        className={`block text-sm ${isDark ? "text-white/60" : "text-gray-500"}`}
      >
        {description}
      </span>
    </span>
    <input
      checked={checked}
      className="mt-1 h-5 w-5 accent-indigo-600"
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      type="checkbox"
    />
  </label>
);

export default PreferenceToggle;
