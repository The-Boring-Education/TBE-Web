import type {
  CourseLanding,
  CourseThemeId,
  LandingCoupon,
  LandingCourse,
  LandingProject,
  LandingStep,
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
const statSchema = z
  .object({
    label: required,
    value: z.number().finite(),
    unit: text.optional(),
    source: required,
    sourceUrl: https,
    chart: z.enum(["COUNTER", "BAR", "LINE"]),
    series: z
      .array(z.object({ x: required, y: z.number().finite() }).strict())
      .max(12)
      .optional(),
  })
  .strict()
  .superRefine((stat, ctx) => {
    if (stat.chart !== "COUNTER" && (stat.series?.length ?? 0) < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["series"],
        message: "Provide 2–12 data points",
      });
    }
  });

const landingSchema = z
  .object({
    why: z
      .object({
        title: text.optional(),
        stats: z.array(statSchema).min(2).max(6),
        imageUrl: https,
      })
      .strict()
      .optional(),
    who: z
      .object({
        personas: z
          .array(
            z
              .object({
                icon: required,
                title: required,
                description: required.max(140),
              })
              .strict(),
          )
          .min(1)
          .max(4),
        notFor: z.array(required).max(4).optional(),
      })
      .strict()
      .optional(),
    outcomes: z
      .object({
        items: z.array(required).min(3).max(8),
        skills: z.array(required).max(12).optional(),
      })
      .strict()
      .optional(),
    testimonials: z
      .array(
        z
          .object({
            name: required,
            role: text.optional(),
            photoUrl: https,
            quote: required.max(300),
          })
          .strict(),
      )
      .max(6)
      .optional(),
    faq: z
      .array(z.object({ q: required, a: required.max(600) }).strict())
      .max(12)
      .optional(),
    cta: z
      .object({ title: text.optional(), subtitle: text.optional() })
      .strict()
      .optional(),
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
  if (result.success) return { ok: true, value: result.data as CourseLanding };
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

export function landingStepSnapshot(step: LandingStep): LandingStep {
  const project = step.type === "MINI_PROJECT";
  return {
    _id: String(step._id),
    name: step.name,
    type: project ? "MINI_PROJECT" : "CHAPTER",
    isOptional: step.isOptional ?? project,
    isFreePreview: step.isFreePreview === true,
    ...(step.key && { key: step.key }),
    ...(step.durationMinutes && { durationMinutes: step.durationMinutes }),
  };
}

function landingProjects(steps: LandingStep[]) {
  const projects: LandingProject[] = [];
  let chapter = 0;
  for (const step of steps) {
    if (step.type !== "MINI_PROJECT") {
      chapter++;
      continue;
    }
    projects.push({
      _id: step._id,
      title: step.name,
      afterChapter: chapter,
      isOptional: step.isOptional ?? true,
      ...(step.durationMinutes && { durationMinutes: step.durationMinutes }),
    });
  }
  return projects;
}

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
  if (landing.why?.stats.length)
    sections.push({ id: "why", data: landing.why });
  if (landing.who?.personas.length)
    sections.push({ id: "who", data: landing.who });
  const steps = (course.chapters ?? []).map(landingStepSnapshot);
  const projects = landingProjects(steps);
  if (projects.length) sections.push({ id: "build", data: projects });
  sections.push({ id: "curriculum", data: steps });
  if (landing.outcomes?.items.length)
    sections.push({ id: "outcomes", data: landing.outcomes });
  if (landing.testimonials?.length)
    sections.push({ id: "testimonials", data: landing.testimonials });
  if (landing.faq?.length) sections.push({ id: "faq", data: landing.faq });
  const cta = {
    ...pricing,
    title: landing.cta?.title || `Ready to learn ${course.name}?`,
    subtitle: landing.cta?.subtitle,
  };
  sections.push({ id: "cta", data: cta });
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
  if (landing.faq?.length)
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: landing.faq.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  return {
    cta,
    projects,
    theme: isCourseTheme(course.theme) ? course.theme : ("aurora" as const),
    sections,
    jsonLd,
    hero,
  };
}
