import { buildLandingView, validateCourseLanding } from "@tbe/constants";
import type { CourseLanding, LandingStat } from "@tbe/types";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LandingStory } from "../../../../../packages/components/src/course-landing";

const motion = vi.hoisted(() => ({ animate: vi.fn(), reduced: true }));
vi.mock("framer-motion", () => ({
  useInView: () => true,
  useReducedMotion: () => motion.reduced,
  animate: motion.animate,
}));
afterEach(() => {
  vi.unstubAllGlobals();
});

const counter: LandingStat = {
  label: "Learners",
  source: "Alumni",
  value: 82,
  chart: "COUNTER",
};
const bar: LandingStat = {
  label: "Openings",
  source: "Jobs",
  sourceUrl: "https://example.org",
  value: 48,
  unit: "k",
  chart: "BAR",
  series: [
    { x: "2022", y: 12 },
    { x: "2025", y: 48 },
  ],
};
const persona = {
  icon: "Code",
  title: "Students",
  description: "New to web development",
};
const quote = {
  name: "Dev",
  role: "Engineer",
  quote: "I built an app",
  photoUrl: "https://example.org/me.png",
};
const faq = { q: "When?", a: "Any time" };
const story: CourseLanding = {
  why: { stats: [counter, bar, { ...bar, label: "Growth", chart: "LINE" }] },
  who: { personas: [persona], notFor: ["Already an expert"] },
  outcomes: { items: ["Design", "Build", "Deploy"], skills: ["React"] },
  testimonials: [quote],
  faq: [faq],
  cta: { title: "Start here", subtitle: "Try the free chapters" },
};

describe("Landing story", () => {
  it("orders only populated sections and generates FAQ structured data", () => {
    const build = (landing: CourseLanding) =>
      buildLandingView({ name: "JS", landing });
    expect(validateCourseLanding(story)).toMatchObject({ ok: true });
    const view = build(story);
    expect(view.sections.map((s) => s.id)).toEqual([
      "hero",
      "why",
      "who",
      "curriculum",
      "outcomes",
      "testimonials",
      "faq",
      "cta",
    ]);
    expect(view.cta).toMatchObject(story.cta!);
    expect(view.jsonLd[1]).toMatchObject({
      "@type": "FAQPage",
      mainEntity: [{ name: faq.q, acceptedAnswer: { text: faq.a } }],
    });
    const empty = build({
      why: { stats: [] },
      who: { personas: [] },
      outcomes: { items: [] },
      testimonials: [],
      faq: [],
    });
    expect(empty.sections.map((s) => s.id)).toEqual([
      "hero",
      "curriculum",
      "cta",
    ]);
    expect(empty.jsonLd).toHaveLength(1);
  });

  it.each([
    { why: { stats: [counter] } },
    { why: { stats: Array(7).fill(counter) } },
    { why: { stats: [counter, { ...bar, series: undefined }] } },
    { why: { stats: [counter, { ...bar, series: [{ x: "x", y: 2 }] }] } },
    {
      why: {
        stats: [
          counter,
          { ...bar, chart: "LINE", series: Array(13).fill({ x: "x", y: 2 }) },
        ],
      },
    },
    { why: { stats: [counter, { ...bar, sourceUrl: "javascript:void(0)" }] } },
    { who: { personas: [] } },
    { who: { personas: Array(5).fill(persona) } },
    { who: { personas: [{ ...persona, description: "x".repeat(141) }] } },
    { outcomes: { items: ["one"] } },
    { testimonials: [{ ...quote, quote: "x".repeat(301) }] },
    { testimonials: [{ ...quote, photoUrl: "data:image/png" }] },
    { faq: Array(13).fill(faq) },
    { faq: [{ ...faq, a: "x".repeat(601) }] },
  ])("rejects invalid section %#", (input) => {
    expect(validateCourseLanding(input).ok).toBe(false);
  });
  it("renders all chart types, linked sources and accessible summaries without motion", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
        unobserve = vi.fn();
      },
    );
    const measure = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 400, 180));
    const { container } = render(<LandingStory id="why" landing={story} />);
    expect(screen.getByLabelText("Learners: 82")).toHaveTextContent("Alumni");
    expect(
      screen.getByLabelText("Openings went from 12k in 2022 to 48k in 2025"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Growth went/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Jobs" })[0]).toHaveAttribute(
      "href",
      bar.sourceUrl,
    );
    await waitFor(
      () => {
        expect(
          container.querySelector(".recharts-bar-rectangle"),
        ).toBeInTheDocument();
        expect(
          container.querySelector(".recharts-line-curve"),
        ).toBeInTheDocument();
      },
      { timeout: 15000 },
    );
    measure.mockRestore();
    expect(motion.animate).not.toHaveBeenCalled();
  }, 20000);
  it("renders personas, outcomes, testimonials and a keyboard-operable accordion", async () => {
    const user = userEvent.setup();
    render(
      <>
        {(["who", "outcomes", "testimonials", "faq"] as const).map((id) => (
          <LandingStory key={id} id={id} landing={story} />
        ))}
      </>,
    );
    for (const text of [
      "Students",
      "Not for you if…",
      "Already an expert",
      "Deploy",
      "React",
      "Engineer",
      quote.quote,
    ])
      expect(screen.getByText(text)).toBeInTheDocument();
    const summary = screen.getByRole("button", { name: faq.q });
    await user.tab();
    expect(summary).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(summary).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(faq.a)).toBeVisible();
    await user.keyboard(" ");
    expect(screen.getByText(faq.a)).not.toBeVisible();
  });
});
