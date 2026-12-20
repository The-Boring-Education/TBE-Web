import type {
  CourseLanding,
  CourseThemeId,
  LandingCoupon,
  LandingCourse,
} from "@tbe/types";
import { z } from "zod";

import { isPaidCourse } from "./shiksha";

export const COURSE_THEMES: Record<
  CourseThemeId,
  {
    label: string;
    colors: {
      bg: string;
      surface: string;
      primary: string;
      accent: string;
      text: string;
      muted: string;
      gradient: [string, string, string];
    };
  }
> = {
  aurora: {
    label: "Aurora",
    colors: {
      bg: "#f5f5ff",
      surface: "#ffffff",
      primary: "#5033ad",
      accent: "#08665f",
      text: "#201b40",
      muted: "#534f70",
      gradient: ["#ede9fe", "#dbeafe", "#ccfbf1"],
    },
  },
  sunset: {
    label: "Sunset",
    colors: {
      bg: "#fff7ed",
      surface: "#ffffff",
      primary: "#ac3213",
      accent: "#993353",
      text: "#421d18",
      muted: "#704539",
      gradient: ["#ffedd5", "#ffeddc", "#ffe4e6"],
    },
  },
  forest: {
    label: "Forest",
    colors: {
      bg: "#f2fbf4",
      surface: "#ffffff",
      primary: "#116347",
      accent: "#4a6313",
      text: "#122d25",
      muted: "#385b50",
      gradient: ["#dcfce7", "#e3faf2", "#ecfccb"],
    },
  },
  midnight: {
    label: "Midnight",
    colors: {
      bg: "#0b1021",
      surface: "#182038",
      primary: "#b3c8ff",
      accent: "#77ebd8",
      text: "#f3f6ff",
      muted: "#c0cae2",
      gradient: ["#231d47", "#15223e", "#113338"],
    },
  },
  candy: {
    label: "Candy",
    colors: {
      bg: "#fff5fb",
      surface: "#ffffff",
      primary: "#9d165e",
      accent: "#6734ac",
      text: "#351531",
      muted: "#714463",
      gradient: ["#fce7f3", "#fae8ff", "#ede9fe"],
    },
  },
};

export const isCourseTheme = (value: unknown): value is CourseThemeId =>
  typeof value === "string" &&
  Object.prototype.hasOwnProperty.call(COURSE_THEMES, value);

const text = z.string().trim();
const required = text.min(1, "Required");
const https = text
  .url()
  .regex(/^https:\/\/\S+$/i, "Use an HTTPS URL")
  .optional();
const landingSchema = z
  .object({
    hero: z
      .object({
        tagline: text.max(140).optional(),
        heroImageUrl: https,
        highlights: z.array(required.max(40)).max(4).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export function validateCourseLanding(
  input: unknown,
):
  | { ok: true; value: CourseLanding }
  | { ok: false; errors: { field: string; message: string }[] } {
  const result = landingSchema.safeParse(input);
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path.join(".") || "landing",
      message: issue.message,
    })),
  };
}

export type LandingSectionId =
  | "hero"
  | "why"
  | "who"
  | "build"
  | "curriculum"
  | "outcomes"
  | "testimonials"
  | "faq"
  | "cta";

export function buildLandingView(
  course: Pick<
    LandingCourse,
    | "name"
    | "description"
    | "coverImageURL"
    | "price"
    | "compareAtPrice"
    | "theme"
    | "landing"
  > &
    Partial<Pick<LandingCourse, "chapters">>,
  featuredCoupon: LandingCoupon | null = null,
) {
  const landing = course.landing ?? {};
  const price = isPaidCourse(course) ? course.price! : 0;
  const pricing = {
    price,
    compareAtPrice: course.compareAtPrice,
    featuredCoupon: price ? featuredCoupon : null,
  };
  const hero = {
    ...pricing,
    title: course.name,
    tagline: landing.hero?.tagline || course.description || "",
    heroImageUrl: landing.hero?.heroImageUrl || course.coverImageURL,
    highlights: landing.hero?.highlights ?? [],
  };
  const sections: { id: LandingSectionId; data: unknown }[] = [
    { id: "hero", data: hero },
  ];
  sections.push({ id: "curriculum", data: course.chapters ?? [] });
  sections.push({ id: "cta", data: pricing });
  const jsonLd: object[] = [
    {
      "@context": "https://schema.org",
      "@type": "Course",
      name: course.name,
      description: course.description ?? "",
      provider: { "@type": "Organization", name: "The Boring Education" },
      offers: {
        "@type": "Offer",
        price,
        priceCurrency: "INR",
        availability: "InStock",
      },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
    },
  ];
  return {
    theme: isCourseTheme(course.theme) ? course.theme : ("aurora" as const),
    sections,
    jsonLd,
    hero,
  };
}
