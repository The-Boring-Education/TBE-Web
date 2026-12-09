import { ANALYTICS_EVENTS } from "@tbe/analytics";
import { LoginWithGoogleButton } from "@tbe/components";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSignIn = vi.fn();
const mockTrackEvent = vi.fn();

const authState = vi.hoisted(() => ({
  isAuthenticated: false,
  isLoading: false,
}));

vi.mock("@tbe/auth", () => ({
  useAuth: () => ({
    isAuthenticated: authState.isAuthenticated,
    isLoading: authState.isLoading,
    signIn: mockSignIn,
    signOut: vi.fn(),
    refreshSession: vi.fn(),
    user: null,
  }),
}));

vi.mock("@tbe/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tbe/analytics")>()),
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({
      children,
      whileHover: _whileHover,
      whileTap: _whileTap,
      ...props
    }: any) => (
      <button type="button" {...props}>
        {children}
      </button>
    ),
  },
}));

describe("LoginWithGoogleButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.isAuthenticated = false;
    authState.isLoading = false;
  });

  it("renders custom text and calls signIn(google) with analytics hooks", () => {
    render(<LoginWithGoogleButton text="Continue with Google" />);

    const btn = screen.getByRole("button", { name: "Continue with Google" });
    expect(btn).toHaveAttribute("data-tbe-analytics-skip-global");
    fireEvent.click(btn);

    expect(mockTrackEvent).toHaveBeenCalledTimes(1);
    expect(mockTrackEvent).toHaveBeenCalledWith(ANALYTICS_EVENTS.LOGIN_CLICK, {
      method: "google",
      label: "Continue with Google",
      source: "login_with_google_button",
    });
    expect(mockSignIn).toHaveBeenCalledWith("google");
  });

  it("renders nothing while loading", () => {
    authState.isLoading = true;
    const { container } = render(<LoginWithGoogleButton />);
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders nothing when already authenticated", () => {
    authState.isAuthenticated = true;
    const { container } = render(<LoginWithGoogleButton />);
    expect(container.querySelector("button")).toBeNull();
  });
});
