import type { CodeContributorsGridProps } from "@tbe/interface";
import { motion } from "framer-motion";
import { useState } from "react";

import StorytellerAvatar from "./StorytellerAvatar";

const contributionsLabel = (count: number) =>
  `${count.toLocaleString("en-IN")} ${count === 1 ? "contribution" : "contributions"}`;

/** Code Contributors with their avatars and contributions, linking to GitHub; "Show all" expands. */
const CodeContributorsGrid = ({
  contributors,
  previewCount = 20,
}: CodeContributorsGridProps) => {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? contributors : contributors.slice(0, previewCount);

  return (
    <div>
      <ul className="grid grid-cols-1 gap-[12px] min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {shown.map((contributor, index) => (
          <motion.li
            key={contributor.login}
            animate={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 8 }}
            transition={{
              duration: 0.25,
              delay: Math.min(index % previewCount, 12) * 0.02,
            }}
          >
            <a
              className="flex items-center gap-[10px] rounded-[14px] border border-zinc-200/80 bg-white p-[10px] transition-colors hover:border-[#FF5757]/40 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5757]/40"
              href={contributor.profileUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <StorytellerAvatar
                name={contributor.login}
                photoUrl={contributor.avatarUrl}
                size="SM"
              />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-zinc-900">
                  @{contributor.login}
                </span>
                <span className="block text-[12px] text-zinc-500">
                  {contributionsLabel(contributor.contributions)}
                </span>
              </span>
            </a>
          </motion.li>
        ))}
      </ul>
      {contributors.length > previewCount && (
        <div className="mt-[20px] flex justify-center">
          <button
            aria-expanded={showAll}
            className="rounded-[12px] border border-zinc-300 bg-white px-[18px] py-[9px] text-[14px] font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
            type="button"
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll ? "Show fewer" : `Show all ${contributors.length}`}
          </button>
        </div>
      )}
    </div>
  );
};

export default CodeContributorsGrid;
