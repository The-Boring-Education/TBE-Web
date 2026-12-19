import {
  LandingHero,
  LandingOffer,
  LandingRoot,
  LandingStatCard,
  PERSONA_ICONS,
} from "@tbe/components/course-landing";
import {
  buildLandingView,
  COURSE_THEMES,
  validateCourseLanding,
} from "@tbe/constants";
import type { CourseLanding, CourseThemeId, LandingStat } from "@tbe/types";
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

function NumberField({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (value: number) => void;
}) {
  return (
    <label className="block text-sm">
      {label}
      <input
        className="block w-full rounded border p-2"
        type="number"
        step="any"
        required
        value={Number.isFinite(value) ? value : ""}
        onChange={(event) => change(event.target.valueAsNumber)}
      />
    </label>
  );
}

function StatFields({
  stat,
  change,
  theme,
}: {
  stat: LandingStat;
  change: (stat: LandingStat) => void;
  theme: CourseThemeId;
}) {
  const patch = (fields: Partial<LandingStat>) =>
    change({ ...stat, ...fields });
  return (
    <>
      <LandingField
        label="Stat label"
        value={stat.label}
        change={(label) => patch({ label })}
      />
      <NumberField
        label="Stat value"
        value={stat.value}
        change={(value) => patch({ value })}
      />
      <LandingField
        label="Unit"
        value={stat.unit}
        change={(unit) => patch({ unit })}
      />
      <LandingField
        label="Source"
        value={stat.source}
        change={(source) => patch({ source })}
      />
      <LandingField
        label="Source URL"
        value={stat.sourceUrl}
        change={(url) => patch({ sourceUrl: url || undefined })}
      />
      <label className="block text-sm">
        Chart
        <select
          className="ml-3 rounded border p-2"
          value={stat.chart}
          onChange={(event) => {
            const chart = event.target.value as LandingStat["chart"];
            patch({
              chart,
              series:
                chart === "COUNTER"
                  ? undefined
                  : (stat.series ?? [
                      { x: "", y: 0 },
                      { x: "", y: 0 },
                    ]),
            });
          }}
        >
          <option value="COUNTER">Counter</option>
          <option value="BAR">Bar</option>
          <option value="LINE">Line</option>
        </select>
      </label>
      {stat.chart !== "COUNTER" && (
        <LandingList
          label="data point"
          min={2}
          max={12}
          values={stat.series}
          create={() => ({ x: "", y: 0 })}
          change={(series) => patch({ series })}
        >
          {(point, replace, i) => (
            <>
              <LandingField
                label={`Point ${i + 1} label`}
                value={point.x}
                change={(x) => replace({ ...point, x })}
              />
              <NumberField
                label={`Point ${i + 1} value`}
                value={point.y}
                change={(y) => replace({ ...point, y })}
              />
            </>
          )}
        </LandingList>
      )}
      <div aria-label="Stat preview" className="pointer-events-none">
        <LandingRoot theme={theme}>
          <LandingStatCard stat={{ ...stat, sourceUrl: undefined }} />
        </LandingRoot>
      </div>
    </>
  );
}

function StoryFields({
  landing,
  theme,
  change,
}: {
  landing: CourseLanding;
  theme: CourseThemeId;
  change: (landing: CourseLanding) => void;
}) {
  const { why, who, outcomes, testimonials, faq, cta } = landing;
  const patch = (fields: CourseLanding) => change({ ...landing, ...fields });
  const heading = "border-t pt-4 text-lg font-semibold";
  return (
    <>
      <h3 className={heading}>Why learn this</h3>
      {why && (
        <>
          <LandingField
            label="Why title"
            value={why.title}
            change={(title) => patch({ why: { ...why, title } })}
          />
          <LandingField
            label="Why image URL"
            value={why.imageUrl}
            change={(url) =>
              patch({ why: { ...why, imageUrl: url || undefined } })
            }
          />
        </>
      )}
      <LandingList<LandingStat>
        label="stat"
        min={2}
        max={6}
        values={why?.stats}
        create={() => ({ label: "", value: 0, source: "", chart: "COUNTER" })}
        change={(stats) =>
          patch({ why: stats.length ? { ...why, stats } : undefined })
        }
      >
        {(stat, replace) => (
          <StatFields stat={stat} theme={theme} change={replace} />
        )}
      </LandingList>

      <h3 className={heading}>Who is this for?</h3>
      <LandingList
        label="persona"
        min={1}
        max={4}
        values={who?.personas}
        create={() => ({ icon: "User", title: "", description: "" })}
        change={(personas) =>
          patch({ who: personas.length ? { ...who, personas } : undefined })
        }
      >
        {(persona, replace) => (
          <>
            <fieldset className="flex flex-wrap gap-2">
              <legend>Persona icon</legend>
              {Object.entries(PERSONA_ICONS).map(([name, Icon]) => (
                <button
                  type="button"
                  key={name}
                  className="rounded border p-2 aria-pressed:bg-blue-100"
                  title={name}
                  aria-label={name}
                  aria-pressed={persona.icon === name}
                  onClick={() => replace({ ...persona, icon: name })}
                >
                  <Icon size={20} aria-hidden />
                </button>
              ))}
            </fieldset>
            <LandingField
              label="Persona title"
              value={persona.title}
              change={(title) => replace({ ...persona, title })}
            />
            <LandingField
              label="Persona description"
              value={persona.description}
              limit={140}
              change={(description) => replace({ ...persona, description })}
            />
          </>
        )}
      </LandingList>
      {who && (
        <LandingList
          label="not for you if"
          max={4}
          values={who.notFor}
          create={() => ""}
          change={(notFor) => patch({ who: { ...who, notFor } })}
        >
          {(value, replace) => (
            <LandingField
              label="Not for you if"
              value={value}
              change={replace}
            />
          )}
        </LandingList>
      )}

      <h3 className={heading}>Outcomes</h3>
      <LandingList
        label="outcome"
        min={3}
        max={8}
        values={outcomes?.items}
        create={() => ""}
        change={(items) =>
          patch({ outcomes: items.length ? { ...outcomes, items } : undefined })
        }
      >
        {(value, replace, i) => (
          <LandingField
            label={`Outcome ${i + 1}`}
            value={value}
            change={replace}
          />
        )}
      </LandingList>
      {outcomes && (
        <LandingList
          label="skill"
          max={12}
          values={outcomes.skills}
          create={() => ""}
          change={(skills) => patch({ outcomes: { ...outcomes, skills } })}
        >
          {(value, replace) => (
            <LandingField label="Skill" value={value} change={replace} />
          )}
        </LandingList>
      )}

      <h3 className={heading}>Testimonials</h3>
      <LandingList<NonNullable<CourseLanding["testimonials"]>[number]>
        label="testimonial"
        values={testimonials}
        create={() => ({ name: "", quote: "" })}
        max={6}
        change={(items) => patch({ testimonials: items })}
      >
        {(item, replace) => (
          <>
            <LandingField
              label="Name"
              value={item.name}
              change={(name) => replace({ ...item, name })}
            />
            <LandingField
              label="Role"
              value={item.role}
              change={(role) => replace({ ...item, role })}
            />
            <LandingField
              label="Photo URL"
              value={item.photoUrl}
              change={(url) => replace({ ...item, photoUrl: url || undefined })}
            />
            <LandingField
              label="Quote"
              value={item.quote}
              limit={300}
              change={(quote) => replace({ ...item, quote })}
            />
          </>
        )}
      </LandingList>

      <h3 className={heading}>FAQ</h3>
      <LandingList
        label="question"
        max={12}
        values={faq}
        create={() => ({ q: "", a: "" })}
        change={(items) => patch({ faq: items })}
      >
        {(item, replace) => (
          <>
            <LandingField
              label="Question"
              value={item.q}
              change={(q) => replace({ ...item, q })}
            />
            <LandingField
              label="Answer"
              value={item.a}
              limit={600}
              change={(a) => replace({ ...item, a })}
            />
          </>
        )}
      </LandingList>
      <h3 className={heading}>Call to action</h3>
      <LandingField
        label="CTA title"
        value={cta?.title}
        change={(title) => patch({ cta: { ...cta, title } })}
      />
      <LandingField
        label="CTA subtitle"
        value={cta?.subtitle}
        change={(subtitle) => patch({ cta: { ...cta, subtitle } })}
      />
    </>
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
        <StoryFields landing={landing} theme={theme} change={setLanding} />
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
