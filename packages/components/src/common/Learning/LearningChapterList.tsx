import type { LearningChapterListProps } from "@tbe/interface";
import { Hammer } from "lucide-react";

import ChapterLink from "./ChapterLink";
import LearningSidebarList from "./LearningSidebarList";

const LearningChapterList = ({
  chapters,
  currentChapterId,
  isLocked = false,
  href,
  onChapterSelect,
  includeIndex = true,
  className = "",
  lockedChapterIds = [],
  previewChapterIds = [],
}: LearningChapterListProps) => {
  return (
    <LearningSidebarList
      items={chapters ?? []}
      className={className}
      getKey={(item) => item?._id?.toString() ?? ""}
      renderItem={(item, index) => {
        const chapterId = item?._id?.toString();
        if (!chapterId) return null;

        const title = includeIndex ? `${index + 1}. ${item.name}` : item.name;
        const chapterHref =
          typeof href === "function" ? href(item, index) : href;

        return (
          <div className="flex items-center w-full">
            {item.type === "MINI_PROJECT" && (
              <Hammer
                aria-label="Mini Project"
                className="mr-2 h-4 w-4 shrink-0 text-primary"
              />
            )}
            <ChapterLink
              chapterId={chapterId}
              content={item.content}
              currentChapterId={currentChapterId}
              handleChapterClick={onChapterSelect}
              href={chapterHref}
              isCompleted={item.isCompleted}
              name={title}
              isLocked={isLocked}
              isStepLocked={lockedChapterIds.includes(chapterId)}
              isFreePreview={previewChapterIds.includes(chapterId)}
            />
          </div>
        );
      }}
    />
  );
};

export default LearningChapterList;
