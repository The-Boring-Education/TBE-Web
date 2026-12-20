import {
  LandingHero,
  LandingOffer,
  LandingRoot,
} from "@tbe/components/course-landing";
import {
  buildLandingView,
  COURSE_THEMES,
  validateCourseLanding,
} from "@tbe/constants";
import type { CourseLanding, CourseThemeId } from "@tbe/types";
import { type FormEvent, type ReactNode, useState } from "react";
import { toast } from "sonner";

import { useUpdateCourse } from "@/api/coursesApi";
import type { Course } from "@/types";

export function LandingField({
  label,
  value = "",
  limit,
  change,
}: {
  label: string;
  value?: string;
  limit?: number;
  change: (value: string) => void;
}) {
  return (
    <label className="block space-y-1 text-sm">
      {label}{" "}
      {limit && (
        <span className="text-gray-500">
          {value.length}/{limit}
        </span>
      )}
      <input
        aria-label={label}
        className="block w-full rounded border p-2"
        value={value}
        onChange={(event) => change(event.target.value)}
      />
    </label>
  );
}

export function LandingList<T>({
  label,
  values = [],
  max,
  min,
  change,
  create,
  children,
}: {
  label: string;
  values?: T[];
  max: number;
  min?: number;
  change: (values: T[]) => void;
  create: () => T;
  children: (value: T, replace: (next: T) => void, index: number) => ReactNode;
}) {
  const move = (index: number, by: number) => {
    const next = values.slice();
    next.splice(index + by, 0, ...next.splice(index, 1));
    change(next);
  };
  return (
    <fieldset className="space-y-3">
      <legend className="font-medium">
        {label} ({values.length}/{max}
        {min ? `, minimum ${min}` : ""})
      </legend>
      {values.map((value, index) => (
        <div className="space-y-3 rounded border p-3" key={index}>
          {children(
            value,
            (next) =>
              change(values.map((item, i) => (i === index ? next : item))),
            index,
          )}
          <div className="flex gap-4 text-sm text-blue-800">
            <button
              type="button"
              disabled={!index}
              onClick={() => move(index, -1)}
            >
              Move up
            </button>
            <button
              type="button"
              disabled={index === values.length - 1}
              onClick={() => move(index, 1)}
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() => change(values.filter((_, i) => i !== index))}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        disabled={values.length >= max}
        className="rounded border p-2 text-sm disabled:opacity-50"
        onClick={() => change([...values, create()])}
      >
        Add {label}
      </button>
    </fieldset>
  );
}

export function CourseLandingForm({ course }: { course: Course }) {
  const [theme, setTheme] = useState<CourseThemeId>(course.theme ?? "aurora");
  const [landing, setLanding] = useState<CourseLanding>(course.landing ?? {});
  const [errors, setErrors] = useState<string[]>([]);
  const save = useUpdateCourse();
  const hero = landing.hero ?? {};
  const patchHero = (patch: CourseLanding["hero"]) =>
    setLanding({ ...landing, hero: { ...hero, ...patch } });
  const view = buildLandingView({ ...course, chapters: [], theme, landing });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = validateCourseLanding(landing);
    if ("errors" in parsed)
      return setErrors(parsed.errors.map((e) => `${e.field}: ${e.message}`));
    setErrors([]);
    try {
      await save.mutateAsync({
        courseId: course._id,
        data: { theme, landing: parsed.value },
      });
      toast.success("Landing page saved");
    } catch {
      setErrors(["Could not save landing page. Please try again."]);
    }
  };
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <form
        onSubmit={submit}
        className="space-y-5 rounded-lg border bg-white p-5"
      >
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 font-semibold">Course theme</legend>
          {(Object.keys(COURSE_THEMES) as CourseThemeId[]).map((id) => {
            const { colors, label } = COURSE_THEMES[id];
            return (
              <label
                key={id}
                className="flex items-center gap-2 rounded-lg p-2"
                style={{
                  background: `linear-gradient(120deg,${colors.gradient.join(",")})`,
                  color: colors.text,
                }}
              >
                <input
                  type="radio"
                  name="theme"
                  checked={theme === id}
                  onChange={() => setTheme(id)}
                />
                {label}
              </label>
            );
          })}
        </fieldset>
        <LandingField
          label="Tagline"
          value={hero.tagline}
          limit={140}
          change={(tagline) => patchHero({ tagline })}
        />
        <LandingField
          label="Hero image URL"
          value={hero.heroImageUrl}
          change={(url) => patchHero({ heroImageUrl: url || undefined })}
        />
        <LandingList
          label="highlight"
          max={4}
          values={hero.highlights}
          create={() => ""}
          change={(highlights) => patchHero({ highlights })}
        >
          {(value, change, i) => (
            <LandingField
              label={`Highlight ${i + 1}`}
              value={value}
              limit={40}
              change={change}
            />
          )}
        </LandingList>
        {errors.length > 0 && (
          <div role="alert" className="text-red-700">
            {errors.map((error, i) => (
              <p key={i}>{error}</p>
            ))}
          </div>
        )}
        <button
          disabled={save.isPending}
          className="rounded bg-blue-800 px-4 py-2 text-white"
        >
          Save landing page
        </button>
      </form>
      <aside className="min-w-0 xl:sticky xl:top-4" aria-label="Live preview">
        <LandingRoot theme={theme}>
          <LandingHero
            {...view.hero}
            heroImageUrl={
              view.hero.heroImageUrl?.startsWith("https://")
                ? view.hero.heroImageUrl
                : undefined
            }
          >
            <LandingOffer {...view.hero} />
          </LandingHero>
        </LandingRoot>
      </aside>
    </div>
  );
}
