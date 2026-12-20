import { render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The Course page hero must not advertise a Paid Course as free (C1: the course
 * page shows "Free" or the price). Found in local agent QA of #1439.
 */

const { userState } = vi.hoisted(() => ({
  userState: { isAuth: true },
}));

vi.mock("@tbe/components", () => {
  const Pass = ({ children }: PropsWithChildren) => <>{children}</>;
  return {
    Section: Pass,
    Text: Pass,
    LinerProgressBar: () => null,
    Button: ({ text }: { text?: ReactNode }) => (
      <button type="button">{text}</button>
    ),
    LinkButton: ({ buttonProps }: { buttonProps?: { text?: ReactNode } }) => (
      <a href="#">{buttonProps?.text}</a>
    ),
    LoginRedirectButton: () => <button type="button">Login</button>,
  };
});

vi.mock("@tbe/hooks", () => ({
  useUser: () => ({ user: { id: "learner-1" }, isAuth: userState.isAuth }),
  useAnalytics: () => ({ trackEvent: vi.fn() }),
  useApi: () => ({ makeRequest: vi.fn() }),
}));

vi.mock("@tbe/gamification", () => ({
  useGamifiedAction: () => ({ triggerGamifiedAction: vi.fn() }),
}));

import CourseHeroContainer from "@tbe/components/containers/Page/Course/CourseHeroContainer";

const renderHero = (price?: number, compareAtPrice?: number) =>
  render(
    <CourseHeroContainer
      id="course-1"
      name="React Basics"
      slug="react-basics"
      isEnrolled={false}
      isPremium={false}
      price={price}
      compareAtPrice={compareAtPrice}
    />,
  );

describe("CourseHeroContainer pricing copy", () => {
  beforeEach(() => {
    userState.isAuth = true;
  });

  it("shows the price on a Paid Course and never calls it free", () => {
    renderHero(499, 999);

    expect(screen.getByText("₹499")).toBeInTheDocument();
    expect(screen.getByText("₹999")).toBeInTheDocument();
    expect(screen.queryByText("100% Free Course")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Free Access • No Card Required/),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Preview free/)).toBeInTheDocument();
  });

  it("keeps the free copy on a Free Course", () => {
    renderHero(0);

    expect(screen.getByText("100% Free Course")).toBeInTheDocument();
    expect(
      screen.getByText("Free Access • No Card Required"),
    ).toBeInTheDocument();
  });

  it("lets a buyer continue before they complete their first chapter", () => {
    render(
      <CourseHeroContainer
        id="paid"
        name="React"
        slug="react"
        price={499}
        isEnrolled
        hasFullAccess
        isPremium={false}
        totalChapters={2}
      />,
    );
    expect(screen.getAllByText(/Continue learning/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Start Learning/)).not.toBeInTheDocument();
  });
});
