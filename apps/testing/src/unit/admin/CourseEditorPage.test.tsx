import CourseEditorPage from "@admin/pages/CourseEditorPage";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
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
}));

vi.mock("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastError, warning: vi.fn() },
}));

vi.mock("@/api/coursesApi", () => ({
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

  it("opens the Steps tab from the URL for an existing course", () => {
    mocks.course = existingCourse;
    renderEditor("/courses/course-1?tab=steps");

    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("No steps yet")).toBeInTheDocument();
  });
});
