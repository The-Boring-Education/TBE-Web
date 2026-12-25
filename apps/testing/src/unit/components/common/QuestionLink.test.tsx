import { ANALYTICS_EVENTS } from "@tbe/analytics";
import { QuestionLink } from "@tbe/components";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockTrackEvent = vi.fn();

vi.mock("@tbe/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tbe/analytics")>()),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

describe("QuestionLink analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const baseProps = {
    href: "#question-1",
    questionId: "q-1",
    title: "Two Sum",
    question: { id: "q-1" },
    isCompleted: false,
    currentQuestionId: "q-2",
    frequency: "Most Asked",
    handleQuestionClick: vi.fn(),
  };

  it("fires question_start exactly once with flat params when unlocked", async () => {
    const user = userEvent.setup();
    render(<QuestionLink {...baseProps} isLocked={false} />);

    await user.click(screen.getByRole("link", { name: /Two Sum/i }));

    expect(mockTrackEvent).toHaveBeenCalledTimes(1);
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.QUESTION_START,
      {
        question_id: "q-1",
        question_title: "Two Sum",
        frequency: "Most Asked",
        is_completed: false,
        source: "question_list",
      },
    );
    expect(baseProps.handleQuestionClick).toHaveBeenCalled();
  });

  it("does not fire analytics when locked", async () => {
    const user = userEvent.setup();
    render(<QuestionLink {...baseProps} isLocked />);

    await user.click(screen.getByRole("link", { name: /Two Sum/i }));

    expect(mockTrackEvent).not.toHaveBeenCalled();
    expect(baseProps.handleQuestionClick).not.toHaveBeenCalled();
  });
});
