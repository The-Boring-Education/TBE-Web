import { CourseStepsPanel } from "@admin/components/courses/CourseStepsPanel";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * C2 test 4: reordering steps in the editor saves the whole new order through
 * the content-order API, and a failed save keeps the server's order and says so.
 * (ReorderableList's own drag/arrow behaviour is covered in ReorderableList.test.)
 */

const mocks = vi.hoisted(() => ({
  reorder: vi.fn(),
  toastError: vi.fn(),
  contentOrderArgs: [] as unknown[],
}));

vi.mock("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastError },
}));

vi.mock("@/api/coursesApi", () => ({
  useDeleteChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateChapter: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/api/contentOrderApi", () => ({
  useContentOrder: (...args: unknown[]) => {
    mocks.contentOrderArgs = args;
    return { mutateAsync: mocks.reorder, isPending: false };
  },
}));

const course = {
  _id: "course-1",
  name: "React Basics",
  slug: "react-basics",
  description: "",
  coverImageURL: "",
  liveOn: "2026-01-01",
  status: "DRAFT" as const,
  roadmap: "Frontend" as const,
  difficultyLevel: "Beginner" as const,
  chapters: [
    {
      _id: "a",
      key: "intro",
      name: "Intro",
      content: "",
      isFreePreview: true,
      durationMinutes: 12,
    },
    { _id: "b", key: "hooks", name: "Hooks", content: "", isOptional: true },
    { _id: "c", key: "state", name: "State", content: "" },
  ],
};

const stepNames = () =>
  screen.getAllByText(/^(Intro|Hooks|State)$/).map((node) => node.textContent);

describe("Course editor Steps tab", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows each step's Preview, Optional and duration badges", () => {
    render(<CourseStepsPanel course={course} />);

    expect(screen.getByText("Preview")).toBeInTheDocument();
    expect(screen.getByText("Optional")).toBeInTheDocument();
    expect(screen.getByText("12 min")).toBeInTheDocument();
  });

  it("saves the whole new order for this course through the content-order API", async () => {
    mocks.reorder.mockResolvedValue({ status: true });
    render(<CourseStepsPanel course={course} />);

    fireEvent.click(screen.getByRole("button", { name: "Move Intro down" }));

    await waitFor(() =>
      expect(mocks.reorder).toHaveBeenCalledWith({
        previousIds: ["a", "b", "c"],
        orderedIds: ["b", "a", "c"],
      }),
    );
    expect(mocks.contentOrderArgs).toEqual(["course-chapters", "course-1"]);
  });

  it("keeps the saved order and shows an error when the save fails", async () => {
    mocks.reorder.mockRejectedValue(
      new Error("The course changed. Refresh and try again."),
    );
    render(<CourseStepsPanel course={course} />);

    fireEvent.click(screen.getByRole("button", { name: "Move Intro down" }));

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "The course changed. Refresh and try again.",
      ),
    );
    expect(stepNames()).toEqual(["Intro", "Hooks", "State"]);
  });
});
