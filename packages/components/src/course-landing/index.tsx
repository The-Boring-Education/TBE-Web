import { buildCheckoutUrl, COURSE_THEMES, isPaidCourse } from "@tbe/constants";
import type {
  LandingActionsProps,
  LandingCurriculumProps,
  LandingHeroProps,
  LandingImageProps,
  LandingOfferProps,
  LandingRootProps,
} from "@tbe/interface";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import { BookOpen, Check, CircleCheck, FolderCode, Lock } from "lucide-react";
import { type CSSProperties, type PropsWithChildren, useRef } from "react";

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
              <a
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
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
