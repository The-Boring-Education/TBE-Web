import type { CoursePageProps } from "@tbe/interface";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import CourseOverview from "../../../../platform/src/components/CourseLandingPage";
import CourseLearnRoute from "../../../../platform/src/pages/shiksha/[courseSlug]/learn";

/**
 * C1 test 8: on a Paid Course, a learner who hasn't bought it gets the Locked
 * Step card (price + Buy link to Platform checkout) instead of the step, and
 * the step's content is never rendered. Free Preview steps render normally.
 */

const { routerState, mocks } = vi.hoisted(() => ({
  routerState: { query: {} as Record<string, string> },
  mocks: { captureException: vi.fn(), request: vi.fn(), landing: vi.fn() },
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
    <div data-testid="markdown-content">{mdxSource}</div>
  ),
}));

vi.mock("@tbe/components", async () => {
  const { default: LockedStepCard } =
    await import("../../../../../packages/components/src/common/Learning/LockedStepCard");
  const { CourseOffer } =
    await import("../../../../../packages/components/src/common/Learning/CoursePriceTag");
  const { StepContent, StepContentUnavailable } =
    await import("../../../../../packages/components/src/stepContent");
  const { default: CertificateContent } =
    await import("../../../../../packages/components/src/common/Certificate/CertificateContent");
  const Pass = ({ children }: PropsWithChildren) => <>{children}</>;
  return {
    CourseOffer,
    ...(await import("../../../../../packages/components/src/course-landing")),
    useCurrentOffer: (
      await import("../../../../../packages/components/src/common/Learning/CoursePriceTag")
    ).useCurrentOffer,
    MDXRenderer: () => null,
    LockedStepCard,
    CertificateContent,
    StepContent,
    StepContentUnavailable,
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

vi.mock("@tbe/gamification", async () => ({
  ...(await import("../../../../../packages/gamification/src/leaderboardFeedback")),
  useGamificationFeedback: () => ({ celebrate: vi.fn() }),
  useGamifiedAction: () => ({ triggerGamifiedAction: vi.fn() }),
}));

vi.mock("@tbe/hooks", () => ({
  useCertificate: () => ({
    certificateRef: { current: null },
    handleDownload: vi.fn(),
  }),
  useAnalytics: () => ({ trackEvent: vi.fn() }),
  useUser: () => ({
    isAuth: true,
    loading: false,
    user: { id: "learner-1", name: "Priya" },
  }),
}));

vi.mock("@tbe/query", () => ({
  useMutation: () => ({ mutateAsync: mocks.request }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: ({ queryKey }: { queryKey: string[] }) =>
    queryKey[0] === "shiksha-course-access"
      ? mocks.landing()
      : {
          data: {
            programName: "React Basics",
            userName: "Priya",
            type: "SHIKSHA",
            date: "12 Dec 2026",
          },
        },
}));

vi.mock("@tbe/utils", async () => {
  const { isPaidCourse } =
    await import("../../../../../packages/utils/src/shiksha");
  return {
    isPaidCourse,
    captureException: mocks.captureException,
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
  render(
    <CourseLearnRoute {...(paidCourseProps() as unknown as CoursePageProps)} />,
  );

describe("Course completion", () => {
  it("opens the finish screen on the last required step without requiring the skipped project", async () => {
    const props = paidCourseProps();
    routerState.query = { courseSlug: "react-basics", chapterId: PREVIEW_ID };
    Object.assign(props.course.chapters[1]!, {
      type: "MINI_PROJECT",
      isOptional: true,
    });
    mocks.request
      .mockResolvedValueOnce({ status: true })
      .mockResolvedValueOnce({ status: true, data: { _id: "earned" } });
    render(<CourseLearnRoute {...(props as unknown as CoursePageProps)} />);
    fireEvent.click(screen.getByText("Mark As Completed"));
    expect(
      await screen.findByText("Projects built: 0 of 1"),
    ).toBeInTheDocument();
    expect(await screen.findByText("View certificate")).toHaveAttribute(
      "href",
      "/certificate/earned",
    );
    expect(mocks.request).toHaveBeenLastCalledWith({
      method: "POST",
      url: "/certificate",
      body: { type: "SHIKSHA", programId: "course-1" },
    });
    expect(mocks.request).toHaveBeenCalledTimes(2);
  });

  it("does not reveal the finish screen from the URL alone", () => {
    routerState.query = { courseSlug: "react-basics", finish: "1" };
    renderLearnPage();
    expect(screen.queryByText("View certificate")).not.toBeInTheDocument();
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("reopens an existing certificate without issuing it again", () => {
    routerState.query = { courseSlug: "react-basics", finish: "1" };
    const props = paidCourseProps();
    Object.assign(props.course, {
      isCompleted: true,
      certificateId: "existing",
    });
    props.course.chapters = [
      { ...props.course.chapters[0]!, isCompleted: true },
    ];
    render(<CourseLearnRoute {...(props as unknown as CoursePageProps)} />);
    expect(screen.getByText("View certificate")).toHaveAttribute(
      "href",
      "/certificate/existing",
    );
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it("finishes on a required project and lists the just-submitted repo", async () => {
    routerState.query = { courseSlug: "react-basics", chapterId: PREVIEW_ID };
    const props = paidCourseProps();
    props.course.chapters = [props.course.chapters[0]!];
    Object.assign(props.course.chapters[0]!, {
      type: "MINI_PROJECT",
      isOptional: false,
    });
    const repoUrl = "https://github.com/me/done";
    mocks.request
      .mockResolvedValueOnce({
        status: true,
        data: { submission: { repoUrl }, isCompleted: true },
        gamification: {
          pointsEarned: 30,
          lifetimePoints: 90,
          countedForLeaderboard: true,
          weekly: { rank: 1 },
        },
      })
      .mockResolvedValueOnce({ status: true, data: { _id: "project-cert" } });
    render(<CourseLearnRoute {...(props as unknown as CoursePageProps)} />);
    fireEvent.change(screen.getByLabelText("GitHub repo URL"), {
      target: { value: repoUrl },
    });
    fireEvent.click(screen.getByText("Submit project"));
    expect(
      await screen.findByText("Projects built: 1 of 1"),
    ).toBeInTheDocument();
    expect(await screen.findByText("View certificate")).toHaveAttribute(
      "href",
      "/certificate/project-cert",
    );
    expect(
      screen.getByText(/Mini Project completed! \+30 points/),
    ).toBeVisible();
    expect(screen.getByText("GitHub repo")).toHaveAttribute("href", repoUrl);
  });
});

describe("Mini Project learn step", () => {
  it("renders a compiled brief and local checklist and submits, reveals and edits links", async () => {
    const props = paidCourseProps();
    routerState.query = { courseSlug: "react-basics", chapterId: PREVIEW_ID };
    Object.assign(props.course.chapters[0]!, {
      type: "MINI_PROJECT",
      isOptional: true,
      contentFormat: "MDX",
      compiled: {
        ok: true,
        compiled: {
          format: "MDX",
          tree: {
            type: "root",
            children: [
              {
                type: "element",
                tagName: "p",
                properties: {},
                children: [{ type: "text", value: "Build a clock" }],
              },
            ],
          },
        },
      },
      requirements: ["Show time"],
      starterRepoUrl: "https://github.com/me/start",
    });
    const repoUrl = "https://github.com/me/clock";
    const liveUrl = "https://example.org/live";
    mocks.request.mockResolvedValueOnce({
      status: true,
      data: {
        submission: { repoUrl, liveUrl },
        solutionUrl: "https://example.org/solution",
      },
    });
    render(<CourseLearnRoute {...(props as unknown as CoursePageProps)} />);
    expect(screen.getByText("Build a clock")).toBeInTheDocument();
    expect(screen.getByText(/Optional: build it/)).toBeInTheDocument();
    expect(screen.getByText("Use the starter repo")).toHaveAttribute(
      "href",
      "https://github.com/me/start",
    );
    expect(screen.queryByText("Mark As Completed")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Show time"));
    expect(mocks.request).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("GitHub repo URL"), {
      target: { value: repoUrl },
    });
    fireEvent.change(screen.getByLabelText(/Live URL/), {
      target: { value: liveUrl },
    });
    fireEvent.click(screen.getByText("Submit project"));
    expect(await screen.findByText("Done ✓")).toBeInTheDocument();
    expect(mocks.request).toHaveBeenCalledWith({
      method: "PUT",
      url: "/user/shiksha/course/submission",
      body: { stepId: PREVIEW_ID, courseId: "course-1", repoUrl, liveUrl },
    });
    expect(screen.getByText("GitHub repo")).toHaveAttribute("href", repoUrl);
    expect(screen.getByText("Live demo")).toHaveAttribute("href", liveUrl);
    expect(screen.getByText("See reference solution")).toHaveAttribute(
      "href",
      "https://example.org/solution",
    );
    fireEvent.click(screen.getByText("Edit"));
    expect(screen.getByLabelText("GitHub repo URL")).toHaveValue(repoUrl);
  });
});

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

    expect(screen.queryByTestId("markdown-content")).not.toBeInTheDocument();
    expect(screen.queryByText("Mark As Completed")).not.toBeInTheDocument();
  });

  it.each(["overview", "locked"])(
    "shows the launch price and pre-applies the offer on the %s page until expiry",
    (surface) => {
      vi.useFakeTimers();
      try {
        const props = paidCourseProps();
        const expiresAt = new Date(Date.now() + 60_000).toISOString();
        const course = {
          ...props.course,
          featuredCoupon: {
            code: "LAUNCH99",
            discountType: "FLAT" as const,
            discountAmount: 400,
            finalAmount: 99,
            expiresAt,
          },
        };
        routerState.query = {
          courseSlug: "react-basics",
          chapterId: LOCKED_ID,
        };
        if (surface === "overview") {
          mocks.landing.mockReturnValue({
            data: { ...course, viewer: "learner-1", completed: [] },
          });
          render(<CourseOverview {...props} course={course} />);
        } else {
          render(
            <CourseLearnRoute
              {...({ ...props, course } as unknown as CoursePageProps)}
            />,
          );
        }
        expect(screen.getAllByText("₹99")[0]).toBeVisible();
        expect(screen.getAllByText("₹499")[0].tagName).toBe("S");
        expect(
          screen.getAllByText("Launch offer: ₹99 with LAUNCH99")[0],
        ).toBeVisible();
        expect(screen.getAllByText(/Ends /)[0]).toHaveAttribute(
          "datetime",
          expiresAt,
        );
        const buy = screen.getAllByRole("link", { name: /^Buy / })[0];
        expect(buy.getAttribute("href")).toContain("coupon=LAUNCH99");
        act(() => {
          vi.advanceTimersByTime(60_001);
        });
        expect(screen.queryByText(/Launch offer/)).toBeNull();
        expect(buy.getAttribute("href")).not.toContain("coupon=");
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("draws the landing price in the course theme's colours, not the page default", () => {
    const props = paidCourseProps();
    const course = { ...props.course, theme: "midnight" as const };
    mocks.landing.mockReturnValue({
      data: { ...course, viewer: "learner-1", completed: [] },
    });
    render(<CourseOverview {...props} course={course} />);
    for (const price of screen.getAllByText("₹499")) {
      expect(price.className).not.toMatch(/text-foreground/);
      expect(price.closest("[data-course-theme]")).toHaveAttribute(
        "data-course-theme",
        "midnight",
      );
    }
  });

  it("renders a Free Preview step's content, and marks the sidebar", () => {
    renderLearnPage();

    expect(screen.getByTestId("markdown-content")).toHaveTextContent(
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
    expect(screen.queryByTestId("markdown-content")).not.toBeInTheDocument();
  });
});

describe("Shiksha learn page with MDX steps (C7 test 9)", () => {
  const mdxCourseProps = (compiled: unknown) => {
    const props = paidCourseProps();
    props.course.access = {
      ...props.course.access,
      hasFullAccess: true,
      lockedStepIds: [],
    };
    props.course.chapters = [
      { ...props.course.chapters[0]!, contentFormat: "MDX", compiled } as never,
    ];
    return props;
  };

  beforeEach(() => {
    routerState.query = { courseSlug: "react-basics", chapterId: PREVIEW_ID };
    mocks.captureException.mockClear();
  });

  it("renders a compiled MDX step with the shared renderer, not the Markdown one", () => {
    render(
      <CourseLearnRoute
        {...(mdxCourseProps({
          ok: true,
          compiled: {
            format: "MDX",
            tree: {
              type: "root",
              children: [
                {
                  type: "element",
                  tagName: "Callout",
                  properties: { type: "TIP", title: "Pro tip" },
                  children: [{ type: "text", value: "Use hooks." }],
                },
              ],
            },
          },
        }) as unknown as CoursePageProps)}
      />,
    );

    expect(screen.getByRole("note", { name: "Pro tip" })).toHaveTextContent(
      "Use hooks.",
    );
    expect(screen.getByTestId("step-content")).toBeInTheDocument();
    expect(screen.queryByTestId("markdown-content")).not.toBeInTheDocument();
  });

  it("shows the fallback card, not an error page, when a stored step doesn't compile, and reports it once", () => {
    render(
      <CourseLearnRoute
        {...(mdxCourseProps({
          ok: false,
          error: { message: "Unknown component <Quizz>", line: 5 },
        }) as unknown as CoursePageProps)}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This step couldn't be displayed",
    );
    // The rest of the page keeps working: title and chapter list still render.
    expect(screen.getByRole("heading", { name: "Intro" })).toBeInTheDocument();
    expect(
      screen.getAllByRole("list", { name: "Chapters" }).length,
    ).toBeGreaterThan(0);
    expect(mocks.captureException).toHaveBeenCalledTimes(1);
    expect(mocks.captureException.mock.calls[0]![1]).toMatchObject({
      extra: { courseId: "course-1", stepId: PREVIEW_ID },
    });
  });

  it("drops the Preview badge once the learner has Full Access", () => {
    const props = paidCourseProps();
    props.course.access = {
      ...props.course.access,
      hasFullAccess: true,
      fullAccessReason: "PURCHASE" as never,
      lockedStepIds: [],
    };
    render(<CourseLearnRoute {...(props as unknown as CoursePageProps)} />);

    const sidebar = screen.getAllByRole("list", { name: "Chapters" })[0];
    expect(within(sidebar).getByText("Intro")).toBeInTheDocument();
    expect(screen.queryByText(/\(preview\)/)).not.toBeInTheDocument();
  });
});
