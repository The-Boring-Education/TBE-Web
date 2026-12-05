import { SITE_SEARCH_SHORTCUTS } from "@tbe/constants";

import type { SearchSource } from "../types";

export const shortcutsSource: SearchSource = {
  name: "shortcuts",
  load: async () =>
    SITE_SEARCH_SHORTCUTS.map((shortcut) => ({
      id: `shortcut:${shortcut.id}`,
      kind: "shortcut" as const,
      title: shortcut.title,
      subtitle: shortcut.description,
      description: shortcut.description,
      app: shortcut.app,
      path: shortcut.path,
      isPremium: false,
      keywords: [...shortcut.keywords],
    })),
};
