import { TOPIC_LABELS } from "@tbe/constants";
import { useDsaQuestionsForTopic, useDsaTopicSummaries } from "@tbe/hooks";
import { queryKeys, useQueryClient } from "@tbe/query";
import {
  encodeDsaQuestionTitleForUrl,
  encodeDsaTopicForUrl,
  findDsaNextTopic,
  resolveDsaNextStep,
} from "@tbe/utils";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const SURFACE = { "data-tbe-surface": "dsa_dashboard" } as const;

const primaryAction =
  "inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#D92D2D] px-4 sm:px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-red-500/20 transition-colors hover:bg-[#C62828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D4D] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#19191D]";

const secondaryAction =
  "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D4D]";

const cardFrame =
  "w-full md:max-w-xl xl:max-w-[440px] rounded-2xl border border-slate-200/90 dark:border-[#29292F] bg-slate-50 dark:bg-[#19191D] p-4 sm:p-5 shadow-2xs";

const topicLabel = (topic: string) => TOPIC_LABELS[topic] ?? topic;

const CardShell = ({
  eyebrow,
  icon,
  title,
  meta,
  children,
}: {
  eyebrow: string;
  icon: ReactNode;
  title: string;
  meta?: string;
  children: ReactNode;
}) => (
  <section aria-labelledby="dsa-up-next-title" className={cardFrame}>
    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#C62828] dark:text-[#FF6B6B]">
      {icon}
      {eyebrow}
    </p>
    <h2
      id="dsa-up-next-title"
      title={title}
      className="mt-2 line-clamp-2 text-lg sm:text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-[#F5F5F5]"
    >
      {title}
    </h2>
    {meta ? (
      <p className="mt-1 text-sm text-slate-600 dark:text-[#9CA3AF]">{meta}</p>
    ) : null}
    <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 sm:gap-x-3">
      {children}
    </div>
  </section>
);

interface DsaUpNextCardProps {
  completedIds: (string | number)[];
  /** True until the learner and their solved questions are known. */
  isProgressLoading: boolean;
}

const DsaUpNextCard = ({
  completedIds,
  isProgressLoading,
}: DsaUpNextCardProps) => {
  const queryClient = useQueryClient();
  const summaries = useDsaTopicSummaries("DSA_YATRA");
  const topics = summaries.data ?? [];
  const nextTopic = findDsaNextTopic(topics);
  const topicQuestions = useDsaQuestionsForTopic(nextTopic, {
    productType: "DSA_YATRA",
  });

  if (summaries.isError || (nextTopic && topicQuestions.isError)) {
    return (
      <CardShell
        eyebrow="Up next"
        icon={<AlertCircle className="h-3.5 w-3.5" aria-hidden />}
        title="Couldn't load your next question"
        meta="Check your connection and try again."
      >
        <button
          type="button"
          {...SURFACE}
          data-tbe-analytics-id="dsa_dashboard_resume_retry"
          onClick={() =>
            void queryClient.invalidateQueries({ queryKey: queryKeys.dsa.all })
          }
          className={primaryAction}
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          Try again
        </button>
        <Link href="/sheets" className={secondaryAction}>
          Open sheets
        </Link>
      </CardShell>
    );
  }

  if (
    isProgressLoading ||
    summaries.isLoading ||
    (nextTopic && topicQuestions.loading)
  ) {
    return (
      <section
        aria-busy="true"
        aria-label="Loading your next question"
        className={cardFrame}
      >
        <div className="animate-pulse motion-reduce:animate-none space-y-3">
          <div className="h-3 w-16 rounded bg-slate-200 dark:bg-[#26262E]" />
          <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-[#26262E]" />
          <div className="h-4 w-24 rounded bg-slate-200 dark:bg-[#26262E]" />
          <div className="h-11 w-full sm:w-48 rounded-xl bg-slate-200 dark:bg-[#26262E]" />
        </div>
      </section>
    );
  }

  const step = resolveDsaNextStep({
    topics,
    nextTopicQuestions: topicQuestions.questions,
    completedIds,
  });

  switch (step.kind) {
    case "QUESTION":
      return (
        <CardShell
          eyebrow={step.isFirst ? "Start here" : "Up next"}
          icon={<Play className="h-3.5 w-3.5 fill-current" aria-hidden />}
          title={step.question.name}
          meta={topicLabel(step.topic)}
        >
          <Link
            href={`/sheets?topic=${encodeDsaTopicForUrl(step.topic)}&question=${encodeDsaQuestionTitleForUrl(step.question.name)}`}
            {...SURFACE}
            data-tbe-analytics-id="dsa_dashboard_resume"
            className={primaryAction}
          >
            {step.isFirst ? "Solve first question" : "Solve next question"}
            <ArrowRight
              className="hidden sm:block h-4 w-4 shrink-0"
              aria-hidden
            />
          </Link>
          <Link href="/sheets" className={secondaryAction}>
            All topics
          </Link>
        </CardShell>
      );
    case "TOPIC":
      return (
        <CardShell
          eyebrow="Up next"
          icon={<Play className="h-3.5 w-3.5 fill-current" aria-hidden />}
          title={topicLabel(step.topic)}
        >
          <Link
            href={`/sheets?topic=${encodeDsaTopicForUrl(step.topic)}`}
            {...SURFACE}
            data-tbe-analytics-id="dsa_dashboard_resume"
            className={primaryAction}
          >
            Open {topicLabel(step.topic)}
            <ArrowRight
              className="hidden sm:block h-4 w-4 shrink-0"
              aria-hidden
            />
          </Link>
        </CardShell>
      );
    case "FREE_DONE":
      return (
        <CardShell
          eyebrow="Free questions done"
          icon={<Sparkles className="h-3.5 w-3.5" aria-hidden />}
          title="You've solved every free question"
          meta={`Lifetime Access opens the other ${step.lockedCount} questions, plus visualizers and patterns.`}
        >
          <Link
            href="/pricing"
            {...SURFACE}
            data-tbe-analytics-id="dsa_dashboard_resume_upgrade"
            className={primaryAction}
          >
            See Lifetime Access
            <ArrowRight
              className="hidden sm:block h-4 w-4 shrink-0"
              aria-hidden
            />
          </Link>
          <Link
            href="/revisions"
            {...SURFACE}
            data-tbe-analytics-id="dsa_dashboard_resume_revise"
            className={secondaryAction}
          >
            Revise solved questions
          </Link>
        </CardShell>
      );
    case "COMPLETE":
      return (
        <CardShell
          eyebrow="Sheet complete"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          title="You've solved every question"
          meta="Revise them to keep the patterns fresh."
        >
          <Link
            href="/revisions"
            {...SURFACE}
            data-tbe-analytics-id="dsa_dashboard_resume_revise"
            className={primaryAction}
          >
            Start revision
            <ArrowRight
              className="hidden sm:block h-4 w-4 shrink-0"
              aria-hidden
            />
          </Link>
        </CardShell>
      );
  }
};

export default DsaUpNextCard;
