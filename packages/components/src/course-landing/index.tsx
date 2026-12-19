import { buildCheckoutUrl, COURSE_THEMES, isPaidCourse } from "@tbe/constants";
import type {
  LandingActionsProps,
  LandingCurriculumProps,
  LandingHeroProps,
  LandingImageProps,
  LandingOfferProps,
  LandingProjectsProps,
  LandingRootProps,
  LandingStatProps,
  LandingStoryProps,
} from "@tbe/interface";
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  BookOpen,
  Briefcase,
  Check,
  CircleCheck,
  Code,
  FolderCode,
  GraduationCap,
  Laptop,
  Lock,
  Rocket,
  Target,
  User,
  Users,
} from "lucide-react";
import {
  type CSSProperties,
  lazy,
  type PropsWithChildren,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

const Chart = lazy(() => import("./Chart"));
export const PERSONA_ICONS = {
  BookOpen,
  Briefcase,
  Code,
  FolderCode,
  GraduationCap,
  Laptop,
  Rocket,
  Target,
  User,
  Users,
};

const card = "min-w-0 rounded-2xl bg-[var(--course-surface)] p-6";
const grid = "grid gap-4 md:grid-cols-2";
const heading = "mb-5 text-2xl font-bold sm:text-3xl";

export function LandingProjects({ projects }: LandingProjectsProps) {
  if (!projects.length) return null;
  return (
    <section aria-labelledby="landing-build">
      <h2 id="landing-build" className={heading}>
        What you&apos;ll build
      </h2>
      <p className="mb-5 text-lg text-[color:var(--course-muted)]">
        Build {projects.length} {projects.length === 1 ? "project" : "projects"}{" "}
        you can show on GitHub
      </p>
      <div className={grid}>
        {projects.map((project) => (
          <LandingReveal key={project._id}>
            <article className={`${card} h-full`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[color:var(--course-accent)]">
                  {project.afterChapter
                    ? `After chapter ${project.afterChapter}`
                    : "Before chapter 1"}
                </span>
                <span className="rounded-full bg-[var(--course-bg)] px-3 py-1 text-sm">
                  {project.isOptional ? "Optional" : "Required"}
                </span>
              </div>
              <h3 className="my-3 text-xl font-bold">{project.title}</h3>
              {project.durationMinutes && <p>{project.durationMinutes} min</p>}
            </article>
          </LandingReveal>
        ))}
      </div>
    </section>
  );
}

export function LandingStatCard({ stat }: LandingStatProps) {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [count, setCount] = useState(stat.value);
  const counter = stat.chart === "COUNTER";
  useEffect(() => {
    if (!counter || reduced || !visible) return;
    const animation = animate(0, stat.value, {
      duration: 0.9,
      onUpdate: (value) => setCount(Math.round(value * 100) / 100),
      onComplete: () => setCount(stat.value),
    });
    return () => animation.stop();
  }, [counter, reduced, stat.value, visible]);
  const series = stat.series ?? [];
  const first = series[0];
  const last = series[series.length - 1];
  const unit = stat.unit ?? "";
  const summary =
    !counter && first && last
      ? `${stat.label} went from ${first.y}${unit} in ${first.x} to ${last.y}${unit} in ${last.x}`
      : `${stat.label}: ${stat.value}${unit}`;
  return (
    <figure ref={ref} aria-label={summary} className={card}>
      <figcaption className="font-semibold">{stat.label}</figcaption>
      <p
        aria-hidden
        className="my-2 text-3xl font-bold text-[color:var(--course-primary)]"
      >
        {counter && visible && !reduced ? count : stat.value}
        {unit}
      </p>
      {!counter && (
        <div aria-hidden className="h-[180px]">
          {(visible || reduced) && (
            <Suspense fallback={null}>
              <Chart stat={stat} animateChart={!reduced} />
            </Suspense>
          )}
        </div>
      )}
      <p className="mt-2 text-sm text-[color:var(--course-muted)]">
        Source:{" "}
        {stat.sourceUrl ? (
          <a className="underline" href={stat.sourceUrl}>
            {stat.source}
          </a>
        ) : (
          stat.source
        )}
      </p>
    </figure>
  );
}

export function LandingStory({ id, landing }: LandingStoryProps) {
  const [expanded, setExpanded] = useState<number | null>(null);
  const prefix = useId();
  const { why, who, outcomes, testimonials, faq } = landing;
  switch (id) {
    case "why":
      return why?.stats.length ? (
        <section>
          <h2 className={heading}>{why.title || "Why learn this"}</h2>
          <div className={grid}>
            {why.stats.map((stat, i) => (
              <LandingStatCard key={i} stat={stat} />
            ))}
          </div>
          {why.imageUrl && (
            <div className="mx-auto mt-4 max-w-2xl">
              <LandingImage src={why.imageUrl} />
            </div>
          )}
        </section>
      ) : null;
    case "who":
      return who?.personas.length ? (
        <section>
          <h2 className={heading}>Who is this for?</h2>
          <div className={grid}>
            {who.personas.map((persona, i) => {
              const Icon = Object.prototype.hasOwnProperty.call(
                PERSONA_ICONS,
                persona.icon,
              )
                ? PERSONA_ICONS[persona.icon as keyof typeof PERSONA_ICONS]
                : User;
              return (
                <article className={card} key={i}>
                  <Icon
                    aria-hidden
                    className="text-[color:var(--course-accent)]"
                  />
                  <h3 className="my-2 text-lg font-bold">{persona.title}</h3>
                  <p>{persona.description}</p>
                </article>
              );
            })}
          </div>
          {who.notFor?.length ? (
            <>
              <h3 className="mb-2 mt-6 text-lg font-semibold">
                Not for you if…
              </h3>
              <ul className="list-disc space-y-2 pl-5">
                {who.notFor.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null;
    case "outcomes":
      return outcomes?.items.length ? (
        <section className={card}>
          <h2 className={heading}>Outcomes</h2>
          <ul className="space-y-3">
            {outcomes.items.map((item, i) => (
              <li className="flex gap-3" key={i}>
                <CircleCheck
                  aria-hidden
                  className="shrink-0 text-[color:var(--course-accent)]"
                />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            {outcomes.skills?.map((skill, i) => (
              <span
                className="rounded-full bg-[var(--course-bg)] px-4 py-2 text-sm font-medium"
                key={i}
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      ) : null;
    case "testimonials":
      return testimonials?.length ? (
        <section>
          <h2 className={heading}>What learners say</h2>
          <div className={grid}>
            {testimonials.map(({ quote, name, role, photoUrl }, i) => (
              <figure className={card} key={i}>
                <blockquote className="text-lg">{quote}</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  {photoUrl && (
                    <img
                      alt=""
                      src={photoUrl}
                      loading="lazy"
                      width={48}
                      height={48}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  )}
                  <div>
                    <strong>{name}</strong>
                    {role && (
                      <p className="text-sm text-[color:var(--course-muted)]">
                        {role}
                      </p>
                    )}
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null;
    case "faq":
      return faq?.length ? (
        <section className={card}>
          <h2 className={heading}>Frequently asked questions</h2>
          {faq.map(({ q, a }, i) => (
            <div key={i} className="border-t py-2">
              <h3>
                <button
                  className="flex w-full justify-between gap-4 py-3 text-left font-semibold"
                  type="button"
                  aria-expanded={expanded === i}
                  aria-controls={`${prefix}-${i}`}
                  onClick={() => setExpanded(expanded === i ? null : i)}
                >
                  {q}
                  <span aria-hidden>{expanded === i ? "−" : "+"}</span>
                </button>
              </h3>
              <p
                id={`${prefix}-${i}`}
                hidden={expanded !== i}
                className="whitespace-pre-line pb-3"
              >
                {a}
              </p>
            </div>
          ))}
        </section>
      ) : null;
  }
}

export function LandingRoot({ theme, children }: LandingRootProps) {
  const { gradient, ...colors } = COURSE_THEMES[theme].colors;
  const style = {
    ...Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [`--course-${key}`, value]),
    ),
    "--course-wash": `linear-gradient(120deg, ${gradient.join(", ")})`,
    backgroundColor: colors.bg,
    color: colors.text,
  } as CSSProperties;
  return (
    <div data-course-theme={theme} style={style} className="px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10 break-words">{children}</div>
    </div>
  );
}

export function LandingReveal({ children }: PropsWithChildren) {
  const reduced = useReducedMotion();
  return reduced ? (
    <div>{children}</div>
  ) : (
    <motion.div
      initial={{ y: 12, opacity: 0.9 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35 }}
    >
      {children}
    </motion.div>
  );
}

export function LandingImage({ src, loading = "lazy" }: LandingImageProps) {
  const target = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-14, 14]);
  return (
    <div ref={target} className="py-4">
      <motion.img
        src={src}
        alt=""
        width={640}
        height={360}
        loading={loading}
        style={reduced ? undefined : { y }}
        className="w-full rounded-2xl object-cover shadow-lg"
      />
    </div>
  );
}

export function LandingHero({
  title,
  tagline,
  highlights,
  heroImageUrl,
  children,
}: LandingHeroProps) {
  return (
    <section
      className={`grid items-center gap-8 rounded-3xl p-6 sm:p-10 ${heroImageUrl ? "lg:grid-cols-2" : ""}`}
      style={{ background: "var(--course-wash)" }}
    >
      <div className="min-w-0 space-y-5">
        <p className="text-sm font-bold uppercase tracking-widest text-[color:var(--course-accent)]">
          Shiksha · Course
        </p>
        <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
          {title}
        </h1>
        <p className="text-lg text-[color:var(--course-muted)]">{tagline}</p>
        {highlights.length > 0 && (
          <ul className="flex flex-wrap gap-3">
            {highlights.map((item, i) => (
              <li
                key={i}
                className="flex items-center gap-2 rounded-full bg-[var(--course-surface)] px-3 py-2 text-sm"
              >
                <Check size={16} aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
      {heroImageUrl && <LandingImage src={heroImageUrl} loading="eager" />}
    </section>
  );
}

export function LandingOffer({
  price,
  compareAtPrice,
  featuredCoupon,
  children,
}: LandingOfferProps) {
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-baseline gap-3">
        <strong className="text-2xl">{price ? `₹${price}` : "Free"}</strong>
        {price > 0 && compareAtPrice && compareAtPrice > price ? (
          <del>₹{compareAtPrice}</del>
        ) : null}
        {price > 0 && featuredCoupon && (
          <span className="font-semibold text-[color:var(--course-accent)]">
            ₹{featuredCoupon.finalAmount} with {featuredCoupon.code}
          </span>
        )}
      </p>
      {children}
    </div>
  );
}

export function LandingActions({
  course,
  learnHref,
  loginHref,
  loading,
  onEnroll,
}: LandingActionsProps) {
  if (loading)
    return (
      <div
        role="status"
        aria-label="Checking course access"
        className="h-12 w-56 rounded-xl bg-[var(--course-muted)] opacity-20"
      />
    );
  const { isEnrolled, hasFullAccess } = course.access;
  const paid = isPaidCourse(course);
  const label = paid ? "Enroll free to preview" : "Enroll free";
  const primary =
    "inline-block rounded-xl bg-[var(--course-primary)] px-5 py-3 font-bold text-[color:var(--course-bg)]";
  if (hasFullAccess)
    return (
      <a className={primary} href={learnHref}>
        Continue learning
      </a>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      {!isEnrolled &&
        (loginHref ? (
          <a className={primary} href={loginHref}>
            {label}
          </a>
        ) : (
          <button className={primary} type="button" onClick={onEnroll}>
            {label}
          </button>
        ))}
      {paid && (
        <a
          className={
            isEnrolled
              ? primary
              : "rounded-xl border border-current px-5 py-3 font-bold"
          }
          href={
            loginHref ||
            buildCheckoutUrl({
              productType: "SHIKSHA",
              productId: course._id,
              coupon: course.featuredCoupon?.code,
              next: learnHref,
            })
          }
        >
          Buy ₹{course.featuredCoupon?.finalAmount ?? course.price}
        </a>
      )}
    </div>
  );
}

export function LandingCurriculum({
  course,
  linkComponent: StepLink = "a",
  stepHref,
}: LandingCurriculumProps) {
  const { chapters, access } = course;
  const locked = new Set(access.lockedStepIds);
  const required = chapters.filter(
    (step) => !(step.isOptional ?? step.type === "MINI_PROJECT"),
  );
  return (
    <section
      id="course-content"
      className="rounded-3xl bg-[var(--course-surface)] p-6 sm:p-10"
    >
      <h2 className="mb-4 text-2xl font-bold">Curriculum</h2>
      {access.isEnrolled && (
        <p className="mb-4 text-[color:var(--course-muted)]">
          Your progress: {required.filter((step) => step.isCompleted).length}/
          {required.length} completed
        </p>
      )}
      <ol className="divide-y">
        {chapters.map((step, index) => {
          const Icon = step.type === "MINI_PROJECT" ? FolderCode : BookOpen;
          return (
            <li key={step._id}>
              <StepLink
                href={stepHref(step._id)}
                className="flex flex-wrap items-center gap-3 py-4 hover:underline"
              >
                <Icon
                  aria-label={
                    step.type === "MINI_PROJECT" ? "Mini project" : "Chapter"
                  }
                  size={20}
                />
                <span className="min-w-32 flex-1 font-medium">
                  {index + 1}. {step.name}
                </span>
                {step.durationMinutes && (
                  <span>{step.durationMinutes} min</span>
                )}
                {step.isFreePreview && (
                  <span className="font-semibold text-[color:var(--course-accent)]">
                    Preview
                  </span>
                )}
                {locked.has(step._id) && <Lock size={16} aria-label="Locked" />}
                {step.isCompleted && (
                  <CircleCheck size={18} aria-label="Completed" />
                )}
              </StepLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
