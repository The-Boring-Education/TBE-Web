import { ANALYTICS_EVENTS } from "@tbe/analytics";
import ReferralsHub from "@tbe/components/referrals/ReferralsHub";
import type { MyReferralsResponse } from "@tbe/types";
import { buildReferralShareIntents } from "@tbe/utils";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockTrackEvent = vi.fn();
vi.mock("@tbe/analytics", async () => {
  const actual = await vi.importActual<any>("@tbe/analytics");
  return {
    ...actual,
    trackEvent: (...args: any[]) => mockTrackEvent(...args),
  };
});

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const sampleEnabledData: MyReferralsResponse = {
  enabled: true,
  referralCode: "TBE-7K2M",
  shareUrl: "https://theboringeducation.com/?ref=TBE-7K2M",
  summary: {
    totalJoined: 3,
    totalSuccessful: 2,
    pointsEarned: 40,
  },
  referrals: [
    {
      id: "ref-1",
      refereeName: "Aarav K.",
      status: "SUCCESSFUL",
      joinedAt: "2026-12-10T10:00:00.000Z",
      successfulAt: "2026-12-11T12:00:00.000Z",
    },
    {
      id: "ref-2",
      refereeName: "Priya",
      status: "JOINED",
      joinedAt: "2026-12-12T08:30:00.000Z",
    },
  ],
};

describe("ReferralsHub (S4 unit)", () => {
  const writeTextMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    writeTextMock.mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });
  });

  it("renders referral code, share link, share channels, summary counts, and masked referee rows", () => {
    const { container } = render(<ReferralsHub data={sampleEnabledData} />);

    const codeEl = screen.getByTestId("referral-code-value");
    expect(codeEl).toHaveTextContent("TBE-7K2M");
    expect(codeEl).not.toHaveClass("truncate");
    expect(codeEl).toHaveClass("whitespace-nowrap");
    expect(screen.getByTestId("referral-share-url")).toHaveTextContent(
      "https://theboringeducation.com/?ref=TBE-7K2M",
    );
    expect(screen.getByTestId("summary-total-joined")).toHaveTextContent("3");
    expect(screen.getByTestId("summary-total-successful")).toHaveTextContent(
      "2",
    );
    expect(screen.getByTestId("summary-points-earned")).toHaveTextContent("40");

    expect(screen.getByText("Aarav K.")).toBeInTheDocument();
    expect(screen.getByText("Successful")).toBeInTheDocument();
    expect(screen.getByText("Priya")).toBeInTheDocument();
    expect(screen.getByText("Joined")).toBeInTheDocument();

    const intents = buildReferralShareIntents(sampleEnabledData.shareUrl!);
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
      "href",
      intents.whatsappUrl,
    );
    expect(screen.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
      "href",
      intents.linkedInUrl,
    );
    expect(screen.getByRole("link", { name: "X" })).toHaveAttribute(
      "href",
      intents.xUrl,
    );

    // Zero raw email text or unmasked PII rendered anywhere.
    expect(container.textContent).not.toMatch(/@/);
  });

  it("renders a clean empty state when referrals list is empty", () => {
    render(
      <ReferralsHub
        data={{
          ...sampleEnabledData,
          summary: { totalJoined: 0, totalSuccessful: 0, pointsEarned: 0 },
          referrals: [],
        }}
      />,
    );

    expect(screen.getByText("No referrals yet")).toBeInTheDocument();
    expect(screen.getByTestId("referral-code-value")).toHaveTextContent(
      "TBE-7K2M",
    );
  });

  it("renders unavailable state when enabled is false", () => {
    render(
      <ReferralsHub
        data={{
          ...sampleEnabledData,
          enabled: false,
        }}
      />,
    );

    expect(
      screen.getByText("Referral program is currently unavailable"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to Learn/i }),
    ).toHaveAttribute("href", "/learn");
  });

  it("fires typed analytics events on Copy Code, Copy Link, and Social Share clicks", async () => {
    render(<ReferralsHub data={sampleEnabledData} />);

    fireEvent.click(screen.getByRole("button", { name: /Copy Code/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith("TBE-7K2M");
    });
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.REFERRAL_LINK_COPY,
      { target: "code", source: "referrals_page" },
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy Link/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(
        "https://theboringeducation.com/?ref=TBE-7K2M",
      );
    });
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.REFERRAL_LINK_COPY,
      { target: "link", source: "referrals_page" },
    );

    fireEvent.click(screen.getByRole("link", { name: "WhatsApp" }));
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.REFERRAL_SHARE_CLICK,
      { channel: "whatsapp", source: "referrals_page" },
    );

    fireEvent.click(screen.getByRole("link", { name: "LinkedIn" }));
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.REFERRAL_SHARE_CLICK,
      { channel: "linkedin", source: "referrals_page" },
    );

    fireEvent.click(screen.getByRole("link", { name: "X" }));
    expect(mockTrackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.REFERRAL_SHARE_CLICK,
      { channel: "x", source: "referrals_page" },
    );
  });
});
