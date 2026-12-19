import { LearnDashboardContainer } from "@tbe/components";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Regression test: progress made in one interview sheet must not show up on
 * every other sheet card.
 *
 * Interview sheets (and the enrolled-sheets payload) expose `name`, not `title`.
 * The enrollment lookup used to compare `s.title` with `sheetItem.title`, which
 * is `undefined === undefined` for every card, so every sheet matched the first
 * enrolled sheet and showed its progress.
 */

const mockRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/learn",
  asPath: "/learn",
  query: {},
  isReady: true,
};

const mockUser = {
  id: "user-platform-123",
  name: "Nitin Verma",
  email: "nitin@theboringeducation.com",
  points: 150,
};

const mocks = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  useGamificationMock: vi.fn(),
  quizApiMock: { getCategories: vi.fn() },
  sendRequestMock: vi.fn(),
}));

vi.mock("next/router", () => ({
  useRouter: () => mockRouter,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@tbe/auth", () => ({
  useAuth: () => mocks.useAuthMock(),
}));

vi.mock("@tbe/gamification", () => ({
  useGamification: () => mocks.useGamificationMock(),
}));

vi.mock("@tbe/services", () => ({
  quizApi: mocks.quizApiMock,
}));

vi.mock("@tbe/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
  sendRequest: (args: any) => mocks.sendRequestMock(args),
}));

vi.mock("@tbe/components/learn/CourseLearningSpace", () => ({
  CourseLearningSpace: () => <div />,
  prefetchCourseData: vi.fn(),
}));

vi.mock("@tbe/components/learn/SheetLearningSpace", () => ({
  SheetLearningSpace: () => <div />,
  prefetchSheetData: vi.fn(),
}));

vi.mock("@tbe/components/learn/QuizCatalogSpace", () => ({
  QuizCatalogSpace: () => <div />,
  prefetchQuizData: vi.fn(),
}));

vi.mock("@tbe/components/learn/QuizPlaySpace", () => ({
  QuizPlaySpace: () => <div />,
}));

// Catalog: three sheets. Like the real API, they have `name` and no `title`.
const catalogSheets = [
  {
    _id: "sheet-python",
    name: "Python Interview Questions",
    slug: "python-interview-questions",
    roadmap: "Backend",
  },
  {
    _id: "sheet-react",
    name: "React.js Interview Questions",
    slug: "react-interview-questions",
    roadmap: "Frontend",
  },
  {
    _id: "sheet-node",
    name: "Node.js & Express Interview Questions",
    slug: "node-js-express-interview-questions",
    roadmap: "Backend",
  },
];

// The user has only made progress in Python (20/40). Also `name`, no `title`.
const enrolledSheets = [
  {
    _id: "sheet-python",
    name: "Python Interview Questions",
    slug: "python-interview-questions",
    progress: { completed: 20, total: 40, percentage: 50 },
  },
];

const openInterviewPrepTab = async () => {
  render(<LearnDashboardContainer user={mockUser} />);
  fireEvent.click(screen.getByRole("button", { name: "Interview Prep" }));
  await waitFor(() => {
    expect(
      screen.getByText("React.js Interview Questions"),
    ).toBeInTheDocument();
  });
};

// Walk up from a card's heading to the card container that holds its button.
const getCard = (title: string) => {
  let node: HTMLElement | null = screen.getByText(title);
  while (node && !node.querySelector("button")) node = node.parentElement;
  if (!node) throw new Error(`No card found for "${title}"`);
  return node;
};

describe("LearnDashboardContainer interview sheet progress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRouter.asPath = "/learn";

    mocks.useAuthMock.mockReturnValue({ user: mockUser, signOut: vi.fn() });
    mocks.useGamificationMock.mockReturnValue({ points: 150 });
    mocks.quizApiMock.getCategories.mockResolvedValue({
      status: true,
      data: [],
    });

    mocks.sendRequestMock.mockImplementation((args: any) => {
      const url: string = args.url ?? "";
      if (url.includes("/user/interview-prep")) {
        return Promise.resolve({ status: true, data: enrolledSheets });
      }
      if (url.includes("/interview-prep")) {
        return Promise.resolve({ status: true, data: catalogSheets });
      }
      return Promise.resolve({ status: true, data: [] });
    });
  });

  it("shows progress only on the sheet the user has actually worked on", async () => {
    await openInterviewPrepTab();

    // Exactly one card carries progress, not all three.
    expect(screen.getAllByText(/50% Solved/)).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: /resume sheet/i }),
    ).toHaveLength(1);

    expect(getCard("Python Interview Questions")).toHaveTextContent(
      "50% Solved",
    );
    expect(getCard("Python Interview Questions")).toHaveTextContent(
      /resume sheet/i,
    );
  });

  it("shows untouched sheets as not started", async () => {
    await openInterviewPrepTab();

    for (const title of [
      "React.js Interview Questions",
      "Node.js & Express Interview Questions",
    ]) {
      const card = getCard(title);
      expect(card).not.toHaveTextContent(/solved/i);
      expect(card).not.toHaveTextContent(/in progress/i);
      expect(card).not.toHaveTextContent(/resume sheet/i);
    }
  });

  it("shows no progress on any sheet when the user has not enrolled in any", async () => {
    mocks.sendRequestMock.mockImplementation((args: any) => {
      const url: string = args.url ?? "";
      if (url.includes("/user/interview-prep")) {
        return Promise.resolve({ status: true, data: [] });
      }
      if (url.includes("/interview-prep")) {
        return Promise.resolve({ status: true, data: catalogSheets });
      }
      return Promise.resolve({ status: true, data: [] });
    });

    await openInterviewPrepTab();

    expect(screen.queryByText(/% Solved/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /resume sheet/i }),
    ).not.toBeInTheDocument();
  });

  it("keeps each sheet's own progress when several sheets are enrolled", async () => {
    mocks.sendRequestMock.mockImplementation((args: any) => {
      const url: string = args.url ?? "";
      if (url.includes("/user/interview-prep")) {
        return Promise.resolve({
          status: true,
          data: [
            enrolledSheets[0],
            {
              _id: "sheet-react",
              name: "React.js Interview Questions",
              slug: "react-interview-questions",
              progress: { completed: 10, total: 40, percentage: 25 },
            },
          ],
        });
      }
      if (url.includes("/interview-prep")) {
        return Promise.resolve({ status: true, data: catalogSheets });
      }
      return Promise.resolve({ status: true, data: [] });
    });

    await openInterviewPrepTab();

    expect(getCard("Python Interview Questions")).toHaveTextContent(
      "50% Solved",
    );
    expect(getCard("React.js Interview Questions")).toHaveTextContent(
      "25% Solved",
    );
    expect(
      getCard("Node.js & Express Interview Questions"),
    ).not.toHaveTextContent(/solved/i);
  });
});
