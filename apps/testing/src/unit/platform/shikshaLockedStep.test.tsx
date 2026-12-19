import { fireEvent, render, screen, within } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CourseLearnRoute from "../../../../platform/src/pages/shiksha/[courseSlug]/learn";

/**
 * C1 test 8: on a Paid Course, a learner who hasn't bought it gets the Locked
 * Step card (price + Buy link to Platform checkout) instead of the step, and
 * the step's content is never rendered. Free Preview steps render normally.
 */

const { routerState } = vi.hoisted(() => ({
  routerState: { query: {} as Record<string, string> },
}));

vi.mock("next/router", () => ({
  useRouter: () => ({
    query: routerState.query,
    asPath: "/shiksha/react-basics/learn",
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@/components/InterviewSheetMDXRenderer", () => ({
  InterviewSheetMDXRenderer: ({ mdxSource }: { mdxSource: string }) => (
    <div data-testid="step-content">{mdxSource}</div>
  ),
}));

vi.mock("@tbe/components", async () => {
  const { default: LockedStepCard } =
    await import("../../../../../packages/components/src/common/Learning/LockedStepCard");
  const Pass = ({ children }: PropsWithChildren) => <>{children}</>;
  return {
    LockedStepCard,
    ActionBanner: () => null,
    CertificateBanner: () => null,
    ContentFeedbackWidget: () => null,
    FeedbackPopup: () => null,
    LinerProgressBar: () => null,
    LoadingSpinner: () => null,
    SEO: () => null,
    SheetHeroContainer: () => null,
    Sheet: Pass,
    SheetContent: () => null,
    SheetTitle: Pass,
    SheetTrigger: Pass,
    Text: Pass,
    Button: ({ text, onClick }: { text?: ReactNode; onClick?: () => void }) => (
      <button type="button" onClick={onClick}>
        {text}
      </button>
    ),
    LearningChapterList: ({
      chapters,
      lockedChapterIds = [],
      previewChapterIds = [],
      onChapterSelect,
    }: {
      chapters: { _id: string; name: string; content?: string }[];
      lockedChapterIds?: string[];
      previewChapterIds?: string[];
      onChapterSelect: (content: string, id: string) => void;
    }) => (
      <ul aria-label="Chapters">
        {chapters.map((chapter) => (
          <li key={chapter._id}>
            <button
              type="button"
              onClick={() =>
                onChapterSelect(chapter.content ?? "", chapter._id)
              }
            >
              {chapter.name}
              {lockedChapterIds.includes(chapter._id) && " (locked)"}
              {previewChapterIds.includes(chapter._id) && " (preview)"}
            </button>
          </li>
        ))}
      </ul>
    ),
    useTrackEnrollment: () => ({ enroll: vi.fn(), isEnrolling: false }),
  };
});

vi.mock("@tbe/gamification", () => ({
  useGamificationFeedback: () => ({ celebrate: vi.fn() }),
  useGamifiedAction: () => ({ triggerGamifiedAction: vi.fn() }),
}));

vi.mock("@tbe/hooks", () => ({
  useAnalytics: () => ({ trackEvent: vi.fn() }),
  useUser: () => ({ user: { id: "learner-1", name: "Priya" } }),
}));

vi.mock("@tbe/query", () => ({
  useMutation: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@tbe/utils", async () => {
  const { isPaidCourse } =
    await import("../../../../../packages/utils/src/shiksha");
  return {
    isPaidCourse,
    captureException: vi.fn(),
    formatDate: () => ({ date: "1 Jan 2026" }),
    getCoursePageProps: vi.fn(),
    sendRequest: vi.fn(),
  };
});

const PREVIEW_ID = "preview-step";
const LOCKED_ID = "locked-step";

const paidCourseProps = () => ({
  slug: "/shiksha/react-basics",
  seoMeta: {} as never,
  meta: "",
  currentChapterId: PREVIEW_ID,
  course: {
    _id: "course-1",
    name: "React Basics",
    slug: "react-basics",
    price: 499,
    compareAtPrice: 999,
    isEnrolled: true,
    chapters: [
      {
        _id: PREVIEW_ID,
        key: "intro",
        name: "Intro",
        content: "Preview body",
        isFreePreview: true,
        isCompleted: false,
      },
      // Locked Steps arrive without content.
      { _id: LOCKED_ID, key: "hooks", name: "Hooks", isCompleted: false },
    ],
    access: {
      isEnrolled: true,
      isPaid: true,
      hasFullAccess: false,
      fullAccessReason: null,
      lockedStepIds: [LOCKED_ID],
    },
  },
});

const renderLearnPage = () =>
  render(<CourseLearnRoute {...(paidCourseProps() as never)} />);

describe("Shiksha learn page on a Paid Course without Full Access", () => {
  beforeEach(() => {
    routerState.query = { courseSlug: "react-basics" };
  });

  it("shows the Locked Step card with the price and a Buy link to checkout, never the step", () => {
    routerState.query = { courseSlug: "react-basics", chapterId: LOCKED_ID };
    renderLearnPage();

    const card = screen.getByRole("region", { name: "Locked chapter" });
    expect(within(card).getByText("Hooks is locked")).toBeInTheDocument();
    expect(within(card).getByText("₹499")).toBeInTheDocument();
    expect(within(card).getByText("₹999")).toBeInTheDocument();

    const buy = within(card).getByRole("link", { name: "Buy now" });
    const url = new URL(buy.getAttribute("href")!, "https://tbe.test");
    expect(url.pathname).toBe("/checkout");
    expect(url.searchParams.get("productType")).toBe("SHIKSHA");
    expect(url.searchParams.get("productId")).toBe("course-1");
    expect(url.searchParams.get("next")).toBe(
      `/shiksha/react-basics/learn?chapterId=${LOCKED_ID}`,
    );

    expect(screen.queryByTestId("step-content")).not.toBeInTheDocument();
    expect(screen.queryByText("Mark As Completed")).not.toBeInTheDocument();
  });

  it("renders a Free Preview step's content, and marks the sidebar", () => {
    renderLearnPage();

    expect(screen.getByTestId("step-content")).toHaveTextContent(
      "Preview body",
    );
    expect(
      screen.queryByRole("region", { name: "Locked chapter" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Intro.*\(preview\)/)).toBeInTheDocument();
    expect(screen.getByText(/Hooks.*\(locked\)/)).toBeInTheDocument();
  });

  it("switches to the Locked Step card when a locked chapter is picked from the sidebar", () => {
    renderLearnPage();

    fireEvent.click(screen.getByText(/Hooks.*\(locked\)/));

    expect(
      screen.getByRole("region", { name: "Locked chapter" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("step-content")).not.toBeInTheDocument();
  });

  it("drops the Preview badge once the learner has Full Access", () => {
    const props = paidCourseProps();
    props.course.access = {
      ...props.course.access,
      hasFullAccess: true,
      fullAccessReason: "PURCHASE" as never,
      lockedStepIds: [],
    };
    render(<CourseLearnRoute {...(props as never)} />);

    const sidebar = screen.getAllByRole("list", { name: "Chapters" })[0];
    expect(within(sidebar).getByText("Intro")).toBeInTheDocument();
    expect(screen.queryByText(/\(preview\)/)).not.toBeInTheDocument();
  });
});
