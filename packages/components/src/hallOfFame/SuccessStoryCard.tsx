import type { SuccessStoryCardProps } from "@tbe/interface";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";

import StorytellerAvatar from "./StorytellerAvatar";

/** Stories longer than this start collapsed, with "Read more". */
const COLLAPSED_LENGTH = 280;

/** "linkedin.com" from "https://www.linkedin.com/posts/…", so visitors see where a link goes. */
const linkSite = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "the web";
  }
};

/** One approved Success Story on the Hall of Fame. */
const SuccessStoryCard = ({ story }: SuccessStoryCardProps) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = story.story.length > COLLAPSED_LENGTH;

  return (
    <motion.article
      animate={{ opacity: 1, y: 0 }}
      className="flex h-full flex-col rounded-[20px] border border-zinc-200/80 bg-white p-[20px] shadow-sm"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.3 }}
    >
      <div className="flex items-center gap-[12px]">
        <StorytellerAvatar
          name={story.name}
          photoUrl={story.photoUrl}
          size="SM"
        />
        <p className="truncate text-[14px] font-bold text-zinc-900">
          {story.name}
        </p>
      </div>

      <h3 className="mt-[14px] text-[17px] font-extrabold leading-snug text-zinc-900">
        {story.title}
      </h3>
      <p
        className={`mt-[8px] whitespace-pre-line text-[14px] leading-relaxed text-zinc-600 ${
          isLong && !expanded ? "line-clamp-5" : ""
        }`}
      >
        {story.story}
      </p>
      {isLong && (
        <button
          aria-expanded={expanded}
          className="mt-[6px] self-start text-[13px] font-semibold text-[#E04848] hover:underline"
          type="button"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}

      {story.link && (
        <a
          className="mt-auto inline-flex items-center gap-[4px] self-start pt-[14px] text-[13px] font-semibold text-zinc-500 hover:text-[#E04848]"
          href={story.link}
          rel="noopener noreferrer nofollow ugc"
          target="_blank"
        >
          See it on {linkSite(story.link)}
          <ArrowUpRight aria-hidden className="h-[14px] w-[14px]" />
        </a>
      )}
    </motion.article>
  );
};

export default SuccessStoryCard;
