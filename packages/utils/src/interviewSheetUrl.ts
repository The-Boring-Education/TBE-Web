/**
 * Slug for an interview question title in sheet URLs (`?question=`), e.g.
 * "What is a closure?" → "what-is-a-closure". Shared by link builders and the
 * sheet page so links always resolve to the same question.
 */
export const encodeInterviewQuestionTitleForUrl = (title: string): string =>
  title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    // Runs are already collapsed to one "-", so an unquantified trim is equivalent and can't backtrack.
    .replace(/^-|-$/g, "");
