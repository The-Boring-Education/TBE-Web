import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ComponentType } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * C2 test 3: the course editor page shows its tabs, says whether the course is
 * Free or Paid from the price as typed, and refuses a crossed-out price below
 * the price before anything is sent.
 */

const mocks = vi.hoisted(() => ({
  course: undefined as Record<string, unknown> | undefined,
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  toastError: vi.fn(),
  changeLink: vi.fn(),
  createCoupon: vi.fn(),
  updateCoupon: vi.fn(),
  exportLearners: vi.fn(async () => undefined),
}));

const { default: CourseEditorPage } = await vi.importActual<{
  default: ComponentType;
}>("@admin/pages/CourseEditorPage");

vi.mock("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastError, warning: vi.fn() },
}));

vi.mock("@/api/coursesApi", () => ({
  exportCourseLearners: mocks.exportLearners,
  useCourseLearners: () => ({
    data: [
      {
        userId: "one",
        name: "Priya",
        email: "learner@example.org",
        fullAccessReason: "PURCHASE",
        enrolledAt: "2026-01-12",
        progress: {
          completedRequired: 3,
          totalRequired: 4,
          projectsBuilt: 1,
          projectsTotal: 2,
        },
        projects: [
          {
            stepId: "timer",
            name: "Timer",
            submission: {
              repoUrl: "https://github.com/me/timer",
              liveUrl: "https://example.org/timer",
            },
          },
        ],
      },
    ],
  }),
  useCourse: () => ({
    data: mocks.course,
    isLoading: false,
    isError: false,
  }),
  useCreateCourse: () => ({
    mutateAsync: mocks.createCourse,
    isPending: false,
  }),
  useUpdateCourse: () => ({
    mutateAsync: mocks.updateCourse,
    isPending: false,
  }),
  useUpdateCourseStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/api/contentOrderApi", () => ({
  useContentOrder: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/api/productsApi", () => ({
  useFlatProducts: () => ({ data: [] }),
  getProductsByIds: (_: unknown, ids: string[]) =>
    ids.map((_id) => ({ _id, name: _id })),
  formatProductDisplayName: (product: { name: string }) => product.name,
}));

vi.mock("@/api/couponsApi", () => ({
  useCoupons: () => ({
    data: [[], ["course-1"], ["other"], ["course-1", "other"]].map(
      (applicableProducts, i) => ({
        _id: String(i),
        code: ["GLOBAL", "ONLY", "OTHER", "BOTH"][i],
        applicableProducts,
        discountPercentage: 20,
        currentUsage: 1,
        maxUsage: 5,
        isActive: true,
        expiryDate: "2099-01-01",
      }),
    ),
  }),
  useCourseCoupon: () => ({ mutateAsync: mocks.changeLink }),
  useMaximumCouponPrice: () => ({ data: 499 }),
  useCreateCoupon: () => ({ mutateAsync: mocks.createCoupon }),
  useUpdateCoupon: () => ({ mutateAsync: mocks.updateCoupon }),
}));
describe("Learners & Submissions", () => {
  it("shows access, progress, searchable submissions and CSV export", () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=learners");
    expect(screen.getByText("Purchase")).toBeInTheDocument();
    expect(screen.getByText("3 of 4")).toBeInTheDocument();
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Repo")).toHaveAttribute(
      "href",
      "https://github.com/me/timer",
    );
    expect(screen.getByText("Live")).toHaveAttribute(
      "href",
      "https://example.org/timer",
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "other" },
    });
    expect(screen.queryByText("Repo")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Export CSV"));
    expect(mocks.exportLearners).toHaveBeenCalledWith("course-1");
  });
});

const existingCourse = {
  _id: "course-1",
  name: "React Basics",
  slug: "react-basics",
  description: "Learn React",
  coverImageURL: "https://cdn.example.com/react.png",
  liveOn: "2026-01-01T00:00:00.000Z",
  status: "DRAFT",
  roadmap: "Frontend",
  difficultyLevel: "Beginner",
  price: 499,
  compareAtPrice: 999,
  chapters: [],
};

const renderEditor = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/courses/new" element={<CourseEditorPage />} />
        <Route path="/courses/:courseId" element={<CourseEditorPage />} />
      </Routes>
    </MemoryRouter>,
  );

const priceBadge = () => screen.getByTestId("course-price-badge");

describe("Admin course editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.course = undefined;
    mocks.updateCourse.mockResolvedValue(existingCourse);
    mocks.createCourse.mockResolvedValue({ ...existingCourse, _id: "new-id" });
  });

  it("shows every tab, with only Details available until the course is created", () => {
    renderEditor("/courses/new");

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Details & Price",
      "Landing Page",
      "Steps",
      "Coupons",
      "Learners & Submissions",
    ]);
    expect(tabs.slice(1).every((tab) => tab.hasAttribute("disabled"))).toBe(
      true,
    );
    expect(screen.queryByLabelText(/premium/i)).not.toBeInTheDocument();
  });

  it("says Free or Paid from the price as it is typed", () => {
    renderEditor("/courses/new");

    expect(priceBadge()).toHaveTextContent("Free Course");
    fireEvent.change(screen.getByLabelText("Price (₹, whole rupees)"), {
      target: { value: "499" },
    });
    expect(priceBadge()).toHaveTextContent("Paid Course");
    fireEvent.change(screen.getByLabelText("Price (₹, whole rupees)"), {
      target: { value: "0" },
    });
    expect(priceBadge()).toHaveTextContent("Free Course");
  });

  it("lists applicable coupons, protects global and last products, and searches unattached codes", async () => {
    mocks.course = { ...existingCourse, featuredCouponId: "3" };
    renderEditor("/courses/course-1?tab=coupons");
    const global = within(screen.getByRole("article", { name: "GLOBAL" }));
    expect(global.getByText("All products")).toBeVisible();
    expect(global.getByText("Detach")).toBeDisabled();
    expect(global.getByText(/Uses 1 \/ 5/)).toBeVisible();
    expect(screen.queryByText("OTHER")).toBeNull();
    fireEvent.click(global.getByText("Make featured"));
    expect(mocks.updateCourse).toHaveBeenCalledWith({
      courseId: "course-1",
      data: { featuredCouponId: "0" },
    });
    fireEvent.click(screen.getByText("Remove featured"));
    expect(mocks.updateCourse).toHaveBeenCalledWith({
      courseId: "course-1",
      data: { featuredCouponId: null },
    });
    fireEvent.click(screen.getByText("Deactivate coupon"));
    expect(mocks.updateCoupon).toHaveBeenCalledWith({
      couponId: "1",
      updatedData: { isActive: false },
    });
    fireEvent.click(
      within(screen.getByRole("article", { name: "BOTH" })).getByText("Detach"),
    );
    expect(mocks.changeLink).toHaveBeenCalledWith({
      action: "detach",
      couponId: "3",
    });
    fireEvent.change(screen.getByPlaceholderText("Search by code"), {
      target: { value: "oth" },
    });
    fireEvent.click(screen.getByText("Attach"));
    expect(mocks.changeLink).toHaveBeenCalledWith({
      action: "attach",
      couponId: "2",
    });
    await waitFor(() => expect(screen.queryByText("Attach")).toBeNull());
  });

  it("prefills the course and requires FREE if the admin removes it for a 100% discount", () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=coupons");
    fireEvent.click(screen.getByText("Create for this course"));
    fireEvent.change(screen.getByLabelText("Discount Percentage"), {
      target: { value: "100" },
    });
    expect(screen.getByText("Create Coupon")).toBeEnabled();
    const selected = screen.getByText("course-1");
    fireEvent.click(within(selected).getByRole("button"));
    expect(screen.getByText("Create Coupon")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Type FREE to confirm"), {
      target: { value: "FREE" },
    });
    expect(screen.getByText("Create Coupon")).toBeEnabled();
  });

  it("refuses a crossed-out price below the price and saves nothing", async () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1");

    fireEvent.change(screen.getByLabelText("Crossed-out price (₹)"), {
      target: { value: "199" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText(
        "Crossed-out price must be 0 or at least the price",
      ),
    ).toBeInTheDocument();
    expect(mocks.updateCourse).not.toHaveBeenCalled();
  });

  it("refuses a price that isn't whole rupees", async () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1");

    fireEvent.change(screen.getByLabelText("Price (₹, whole rupees)"), {
      target: { value: "9.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText(
        "Price must be a whole number of rupees (0 or more)",
      ),
    ).toBeInTheDocument();
    expect(mocks.updateCourse).not.toHaveBeenCalled();
  });

  it("saves prices as whole rupees and never sends isPremium", async () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1");

    fireEvent.change(screen.getByLabelText("Crossed-out price (₹)"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mocks.updateCourse).toHaveBeenCalledTimes(1));
    const { data } = mocks.updateCourse.mock.calls[0]![0];
    expect(data).toMatchObject({ price: 499, compareAtPrice: null });
    expect(data).not.toHaveProperty("isPremium");
  });

  it("validates, previews and saves the Landing theme and hero", async () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=landing");
    fireEvent.click(screen.getByLabelText("Forest"));
    fireEvent.change(screen.getByLabelText("Hero image URL"), {
      target: { value: "http://example.org" },
    });
    fireEvent.click(screen.getByText("Save landing page"));
    expect(screen.getByRole("alert")).toHaveTextContent("hero.heroImageUrl");
    expect(mocks.updateCourse).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Hero image URL"), {
      target: { value: "https://example.org" },
    });
    fireEvent.change(screen.getByLabelText("Tagline"), {
      target: { value: "Build things" },
    });
    expect(screen.getByLabelText("Live preview")).toHaveTextContent(
      "Build things",
    );
    fireEvent.click(screen.getByText("Save landing page"));
    expect(mocks.updateCourse).toHaveBeenCalledWith({
      courseId: "course-1",
      data: {
        theme: "forest",
        landing: {
          hero: {
            heroImageUrl: "https://example.org",
            tagline: "Build things",
          },
        },
      },
    });
  });

  it("edits and reorders story sections with live stat previews and limits", () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=landing");
    const click = (name: string) => fireEvent.click(screen.getByText(name));
    const fill = (field: string, value: string) =>
      fireEvent.change(screen.getByLabelText(field), { target: { value } });
    click("Add stat");
    fill("Stat label", "Jobs");
    fill("Source", "Report");
    fill("Chart", "BAR");
    fill("Point 1 label", "2020");
    fill("Point 2 label", "2024");
    fill("Point 2 value", "50");
    expect(screen.getByLabelText("Stat preview")).toHaveTextContent("Jobs");
    click("Save landing page");
    expect(screen.getByRole("alert")).toHaveTextContent("why.stats");
    click("Add stat");
    fireEvent.change(screen.getAllByLabelText("Stat label")[1]!, {
      target: { value: "Hiring" },
    });
    fireEvent.change(screen.getAllByLabelText("Source")[1]!, {
      target: { value: "Survey" },
    });
    click("Add persona");
    fireEvent.click(screen.getByRole("button", { name: "Code" }));
    fill("Persona title", "Students");
    fill("Persona description", "Learn JS");
    click("Add not for you if");
    fill("Not for you if", "Senior");
    click("Add outcome");
    click("Add outcome");
    click("Add outcome");
    fill("Outcome 1", "Design");
    fill("Outcome 2", "Build");
    fill("Outcome 3", "Deploy");
    fireEvent.click(
      within(
        screen.getByLabelText("Outcome 2").closest("fieldset")!,
      ).getAllByText("Move up")[1]!,
    );
    click("Add skill");
    fill("Skill", "JS");
    click("Add testimonial");
    fill("Name", "Dev");
    fill("Quote", "Excellent");
    click("Add question");
    fill("Question", "When?");
    fill("Answer", "x".repeat(601));
    fill("CTA title", "Start");
    fill("CTA subtitle", "Learn");
    click("Save landing page");
    expect(screen.getByRole("alert")).toHaveTextContent("faq.0.a");
    expect(mocks.updateCourse).not.toHaveBeenCalled();
    fill("Answer", "Now");
    click("Save landing page");
    expect(mocks.updateCourse.mock.calls[0]![0].data.landing).toMatchObject({
      why: {
        stats: [
          {
            chart: "BAR",
            series: [
              { x: "2020", y: 0 },
              { x: "2024", y: 50 },
            ],
          },
          { label: "Hiring" },
        ],
      },
      who: {
        personas: [{ icon: "Code", title: "Students" }],
        notFor: ["Senior"],
      },
      outcomes: { items: ["Build", "Design", "Deploy"], skills: ["JS"] },
      testimonials: [{ quote: "Excellent" }],
      faq: [{ q: "When?", a: "Now" }],
      cta: { title: "Start", subtitle: "Learn" },
    });
  });

  it("opens the Steps tab from the URL for an existing course", () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=steps");

    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("No steps yet")).toBeInTheDocument();
  });
});
