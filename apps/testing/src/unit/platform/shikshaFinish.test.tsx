import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import type {
  ExtendedCourseChapterModel,
  LandingPageProps,
} from "@tbe/interface";
import { fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CourseFinishScreen } from "../../../../platform/src/components/CourseFinishScreen";
import { learningPath } from "../../../../platform/src/lib/shiksha/learningPath";
import CoursePage from "../../../../platform/src/pages/shiksha/[courseSlug]/index";

const mocks = vi.hoisted(() => ({
  download: vi.fn(async () => undefined),
  award: vi.fn(),
  query: vi.fn(),
}));

vi.mock("@tbe/components", async () => ({
  ...(await import("../../../../../packages/components/src/course-landing")),
  CourseOffer: () => null,
  useCurrentOffer: () => null,
  useTrackEnrollment: () => ({ enroll: vi.fn(), isEnrolling: false }),
  CertificateContent: (
    await import("../../../../../packages/components/src/common/Certificate/CertificateContent")
  ).default,
  SEO: () => null,
  CoursePriceTag: () => null,
  LoadingSpinner: () => null,
}));
vi.mock("@tbe/hooks", () => ({
  useUser: () => ({ user: { id: "learner" }, isAuth: true, loading: false }),
  useCertificate: () => ({
    certificateRef: { current: null },
    handleDownload: mocks.download,
  }),
}));
vi.mock("@tbe/gamification", () => ({
  useGamifiedAction: () => ({ triggerGamifiedAction: mocks.award }),
}));
vi.mock("@tbe/query", () => ({
  useQuery: mocks.query,
  useQueryClient: () => ({}),
}));
vi.mock("@tbe/utils", () => ({
  getCoursePageProps: vi.fn(),
  sendRequest: vi.fn(),
}));
vi.mock("framer-motion", () => ({
  useReducedMotion: () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  motion: {
    div: ({ children }: PropsWithChildren) => (
      <div data-testid="celebration">{children}</div>
    ),
  },
}));

const submission = {
  repoUrl: "https://github.com/me/timer",
  liveUrl: "https://example.org/live",
};
const steps = [
  { _id: "skipped", name: "Clock", type: "MINI_PROJECT", isOptional: true },
  { _id: "read", name: "Intro", isCompleted: true },
  {
    _id: "built",
    name: "Timer",
    type: "MINI_PROJECT",
    isOptional: false,
    submission,
  },
] as unknown as ExtendedCourseChapterModel[];

const finish = () =>
  render(
    <CourseFinishScreen
      path={learningPath("web", steps)}
      name="Web"
      certificateId="cert-1"
      generating={false}
      retry={vi.fn()}
    />,
  );

describe("Shiksha finish and resume", () => {
  beforeEach(() => {
    mocks.query.mockReturnValue({
      data: {
        userName: "Priya",
        programName: "Web",
        type: "SHIKSHA",
        date: "10 Dec 2026",
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("targets unfinished required work before skipped projects, then the finish screen", () => {
    const read = { ...steps[1]!, isCompleted: false };
    const project = { ...steps[2]!, submission: undefined, isCompleted: true };
    expect(learningPath("web", [steps[0]!, read, project]).resumeHref).toBe(
      "/shiksha/web/learn?chapterId=read",
    );
    expect(
      learningPath("web", [steps[0]!, steps[1]!, project]).resumeHref,
    ).toBe("/shiksha/web/learn?chapterId=built");
    expect(learningPath("web", steps).resumeHref).toBe(
      "/shiksha/web/learn?chapterId=skipped",
    );
    expect(learningPath("web", steps.slice(1)).resumeHref).toBe(
      "/shiksha/web/learn?finish=1",
    );
  });

  it("wires the overview progress, certificate and resume links for an enrolled learner", () => {
    const access = {
      isPaid: false,
      isEnrolled: true,
      hasFullAccess: true,
      lockedStepIds: [],
    };
    mocks.query.mockReturnValue({
      data: { viewer: "learner", access, completed: ["read", "built"] },
    });
    const props: LandingPageProps = {
      slug: "web",
      seoMeta: {} as LandingPageProps["seoMeta"],
      course: {
        _id: "web",
        slug: "web",
        name: "Web",
        access,
        chapters: steps.map((step) => ({ ...step, _id: String(step._id) })),
      },
    };
    render(<CoursePage {...props} />);
    expect(screen.getByText(/2\/2 completed/)).toBeInTheDocument();
    expect(screen.getByText("Projects built: 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Your certificate")).toHaveAttribute(
      "href",
      "/shiksha/web/learn?finish=1",
    );
    expect(screen.getAllByText("Continue learning")[0]).toHaveAttribute(
      "href",
      "/shiksha/web/learn?chapterId=skipped",
    );
  });

  it("renders the certificate, downloads it, shares with points, and links to submitted and skipped work", () => {
    const open = vi.fn();
    vi.stubGlobal("open", open);
    finish();
    expect(screen.getByText("Priya")).toBeInTheDocument();
    expect(screen.getByText("View certificate")).toHaveAttribute(
      "href",
      "/certificate/cert-1",
    );
    expect(screen.getByText("Projects built: 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("GitHub repo")).toHaveAttribute(
      "href",
      submission.repoUrl,
    );
    expect(screen.getByText("Live demo")).toHaveAttribute(
      "href",
      submission.liveUrl,
    );
    expect(screen.getByText("Build it now")).toHaveAttribute(
      "href",
      "/shiksha/web/learn?chapterId=skipped",
    );
    expect(screen.getByText(/What next/)).toHaveAttribute(
      "href",
      "/shiksha/explore",
    );
    expect(screen.getByTestId("celebration")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Download"));
    expect(mocks.download).toHaveBeenCalledWith("Web");
    fireEvent.click(screen.getByText("Share on LinkedIn"));
    const share = new URL(String(open.mock.calls[0]![0]));
    expect(share.hostname).toBe("www.linkedin.com");
    expect(share.searchParams.get("text")).toContain("completed Web");
    expect(share.searchParams.get("text")).toContain(
      `${window.location.origin}/certificate/cert-1`,
    );
    expect(mocks.award).toHaveBeenCalledWith(
      expect.objectContaining({ gamificationAction: "SOCIAL_SHARE" }),
    );
  });

  it("scales the certificate text to the small preview instead of the viewport", () => {
    finish();
    const preview = screen.getByText("Priya").closest(".certificate-preview");
    expect(preview).not.toBeNull();
    const css = readFileSync(
      resolve(__dirname, "../../../../platform/src/styles/globals.css"),
      "utf8",
    ).replace(/\s+/g, " ");
    expect(css).toMatch(
      /\.certificate-preview \{[^}]*container-type: inline-size/,
    );
    for (const layer of ["userName", "coursename", "date"])
      expect(css).toMatch(
        new RegExp(
          `\\.certificate-preview \\.certificate-${layer}[^{]*\\{[^}]*font-size: [\\d.]+cqw`,
        ),
      );
  });

  it("keeps the achievement but disables motion for reduced motion", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    finish();
    expect(screen.getByText("You completed Web!")).toBeInTheDocument();
    expect(screen.queryByTestId("celebration")).not.toBeInTheDocument();
  });
});
