import {
  buildLandingView,
  COURSE_THEMES,
  validateCourseLanding,
} from "@tbe/constants";
import type { LandingCourse } from "@tbe/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  LandingActions,
  LandingCurriculum,
  LandingHero,
  LandingRoot,
} from "../../../../../packages/components/src/course-landing";

vi.mock("framer-motion", () => ({
  motion: { img: "img", div: "div" },
  useReducedMotion: () => true,
  useScroll: () => ({ scrollYProgress: 1 }),
  useTransform: () => 14,
}));

const course: LandingCourse = {
  _id: "1",
  slug: "js",
  name: "JS",
  description: "Basics",
  coverImageURL: "https://example.org/js.png",
  chapters: [
    { _id: "first", name: "Intro", durationMinutes: 5, isFreePreview: true },
  ],
  access: {
    isPaid: false,
    isEnrolled: false,
    hasFullAccess: false,
    lockedStepIds: ["first"],
  },
};

describe("Landing template", () => {
  it("falls back to course fields, with only the required sections", () => {
    const view = buildLandingView(course);
    expect(view.sections.map((section) => section.id)).toEqual([
      "hero",
      "curriculum",
      "cta",
    ]);
    expect(view.hero).toMatchObject({
      title: "JS",
      tagline: "Basics",
      heroImageUrl: course.coverImageURL,
    });
    expect(view.theme).toBe("aurora");
  });

  it.each([0, 499])("sets the INR offer to %i", (price) => {
    expect(buildLandingView({ ...course, price }).jsonLd).toMatchObject([
      {
        "@type": "Course",
        offers: { price, priceCurrency: "INR", availability: "InStock" },
        hasCourseInstance: { courseMode: "online" },
      },
    ]);
  });

  it("trims content and reports each invalid hero field", () => {
    expect(validateCourseLanding({ hero: { tagline: " Hello " } })).toEqual({
      ok: true,
      value: { hero: { tagline: "Hello" } },
    });
    const result = validateCourseLanding({
      hero: {
        tagline: "a".repeat(141),
        highlights: ["a".repeat(41), "b", "c", "d", "e"],
        heroImageUrl: "http://example.org",
      },
    });
    expect(result.ok).toBe(false);
    if ("errors" in result)
      expect(result.errors.map((e) => e.field)).toEqual(
        expect.arrayContaining([
          "hero.tagline",
          "hero.highlights",
          "hero.highlights.0",
          "hero.heroImageUrl",
        ]),
      );
  });

  it.each(Object.values(COURSE_THEMES))(
    "scopes $label and disables reduced-motion parallax",
    (palette) => {
      const theme = Object.keys(COURSE_THEMES).find(
        (key) =>
          COURSE_THEMES[key as keyof typeof COURSE_THEMES].label ===
          palette.label,
      ) as keyof typeof COURSE_THEMES;
      const { container } = render(
        <LandingRoot theme={theme}>
          <LandingHero {...buildLandingView(course).hero} />
          <LandingCurriculum
            course={course}
            stepHref={(id) => `/learn?chapterId=${id}`}
          />
        </LandingRoot>,
      );
      expect(screen.getByRole("heading", { name: "JS" })).toBeInTheDocument();
      expect(container.querySelector("img")!.style.transform).toBe("");
      expect(container.querySelector("img")!.style.getPropertyValue("y")).toBe(
        "",
      );
      expect(screen.getByRole("link")).toHaveAttribute(
        "href",
        "/learn?chapterId=first",
      );
      expect(screen.getByText("Preview")).toBeInTheDocument();
      expect(container.firstElementChild).toHaveAttribute(
        "data-course-theme",
        theme,
      );
    },
  );

  it.each([
    [0, false, false, true, "Enroll free"],
    [0, false, false, false, "Enroll free"],
    [499, false, false, false, "Enroll free to preview"],
    [499, true, false, false, "Buy ₹499"],
    [499, true, true, false, "Continue learning"],
  ] as const)(
    "shows actions for price %i, enrolled %s, full %s, guest %s",
    (price, isEnrolled, hasFullAccess, guest, label) => {
      render(
        <LandingActions
          course={{
            ...course,
            price,
            access: { ...course.access, isEnrolled, hasFullAccess },
          }}
          learnHref="/learn"
          loginHref={guest ? "/login" : undefined}
          loading={false}
          onEnroll={vi.fn()}
        />,
      );
      expect(screen.getByText(label)).toBeInTheDocument();
      if (guest)
        expect(screen.getByRole("link")).toHaveAttribute("href", "/login");
      if (price && !hasFullAccess)
        expect(screen.getByText("Buy ₹499")).toHaveAttribute(
          "href",
          expect.stringContaining("productType=SHIKSHA"),
        );
      else expect(screen.queryByText(/Buy/)).not.toBeInTheDocument();
    },
  );

  it("never flashes Buy while loading", () => {
    render(
      <LandingActions
        course={{ ...course, price: 499 }}
        learnHref="/learn"
        loading
        onEnroll={vi.fn()}
      />,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByText(/Buy/)).not.toBeInTheDocument();
  });
});
