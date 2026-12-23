import type { LandingPageProps } from "@tbe/interface";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import CourseLandingPage from "../../../../platform/src/components/CourseLandingPage";

const mocks = vi.hoisted(() => ({
  event: vi.fn(),
  query: vi.fn(),
  request: vi.fn(),
}));
vi.mock("@tbe/analytics", () => ({
  ANALYTICS_EVENTS: { VIEW_ITEM: "view_item" },
  trackEvent: mocks.event,
}));
vi.mock("@tbe/components", async () => ({
  ...(await import("../../../../../packages/components/src/course-landing")),
  ...(await import("../../../../../packages/components/src/common/Learning/CoursePriceTag")),
  SEO: () => null,
  useTrackEnrollment: () => ({ enroll: vi.fn(), isEnrolling: false }),
}));
vi.mock("@tbe/hooks", () => ({
  useUser: () => ({ isAuth: true, user: { id: "learner" }, loading: false }),
}));
vi.mock("@tbe/query", () => ({
  useQuery: mocks.query,
  useQueryClient: () => ({}),
}));
vi.mock("@tbe/utils", async () => ({
  isPaidCourse: (await import("@tbe/constants")).isPaidCourse,
  sendRequest: mocks.request,
}));
vi.mock("framer-motion", () => ({ useReducedMotion: () => true }));

const props: LandingPageProps = {
  slug: "js",
  seoMeta: {} as LandingPageProps["seoMeta"],
  course: {
    _id: "course",
    slug: "js",
    name: "JS",
    price: 499,
    compareAtPrice: 799,
    chapters: [
      { _id: "intro", name: "Intro" },
      {
        _id: "build",
        name: "Make a timer",
        type: "MINI_PROJECT",
        isFreePreview: true,
      },
    ],
    access: {
      isEnrolled: false,
      isPaid: true,
      hasFullAccess: false,
      lockedStepIds: ["intro", "build"],
    },
  },
};

describe("Project course landing", () => {
  it("keeps the static cards, tracks one view and hydrates coupon and progress without caching project details", async () => {
    mocks.query.mockReturnValue({ data: undefined });
    const { rerender } = render(<CourseLandingPage {...props} />);
    expect(
      screen.getByText("Build 1 project you can show on GitHub"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.queryByText(/Buy/)).not.toBeInTheDocument();
    const options = mocks.query.mock.calls[0]![0];
    expect(options).toMatchObject({
      queryKey: ["shiksha-course-access", "course"],
      staleTime: 300000,
    });
    mocks.request.mockResolvedValue({
      status: true,
      data: {
        ...props.course,
        access: {
          ...props.course.access,
          isEnrolled: true,
          lockedStepIds: ["intro"],
        },
        chapters: [
          {
            _id: "build",
            isCompleted: true,
            content: "private brief",
            requirements: ["private"],
          },
        ],
        featuredCoupon: {
          code: "SAVE",
          discountType: "FLAT",
          discountAmount: 100,
          finalAmount: 399,
        },
      },
    });
    const data = await options.queryFn();
    expect(JSON.stringify(data)).not.toContain("private");
    mocks.query.mockReturnValue({ data });
    rerender(<CourseLandingPage {...props} />);
    expect(screen.getByText(/0\/1 completed/)).toBeInTheDocument();
    expect(screen.getByText("Projects built: 1 of 1")).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Buy ₹399" })[0],
    ).toHaveAttribute("href", expect.stringContaining("coupon=SAVE"));
    expect(screen.getAllByText(/with SAVE/)).toHaveLength(2);
    expect(mocks.event).toHaveBeenCalledTimes(1);
    expect(mocks.event).toHaveBeenCalledWith(
      "view_item",
      expect.objectContaining({ currency: "INR", value: 499 }),
    );
  });

  it("keeps preview navigation private and independent of the browser viewer", () => {
    mocks.query.mockReturnValue({ data: undefined });
    render(
      <CourseLandingPage
        {...props}
        previewToken="signed"
        course={{
          ...props.course,
          access: {
            ...props.course.access,
            isEnrolled: true,
            hasFullAccess: true,
            lockedStepIds: [],
          },
        }}
      />,
    );
    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false }),
    );
    expect(screen.getByText("Preview, not published")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Make a timer/ })).toHaveAttribute(
      "href",
      "/shiksha/js/learn?preview=signed&chapterId=build",
    );
    expect(mocks.event).not.toHaveBeenCalled();
  });
});
