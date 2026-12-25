import { ANALYTICS_EVENTS, trackEvent } from '@tbe/analytics';
import {
  ActionBanner,
  Button,
  CertificateBanner,
  ContentFeedbackWidget,
  FeedbackPopup,
  LearningChapterList,
  LinerProgressBar,
  LoadingSpinner,
  LockedStepCard,
  SEO,
  Sheet,
  SheetContent,
  SheetHeroContainer,
  SheetTitle,
  SheetTrigger,
  StepContent,
  StepContentUnavailable,
  Text,
  useTrackEnrollment,
} from '@tbe/components';
import { routes } from '@tbe/constants';
import {
  toGamificationSummary,
  useGamificationFeedback,
  useGamifiedAction,
} from '@tbe/gamification';
import { useUser } from '@tbe/hooks';
import type { CoursePageProps } from '@tbe/interface';
import { useMutation, useQueryClient } from '@tbe/query';
import { captureException, getCoursePageProps, sendRequest } from '@tbe/utils';
import { useReducedMotion } from 'framer-motion';
import { List } from 'lucide-react';
import type { GetServerSidePropsContext } from 'next';
import { useRouter } from 'next/router';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { FaLock, FaTrophy } from 'react-icons/fa';

import { InterviewSheetMDXRenderer } from '@/components/InterviewSheetMDXRenderer';

import { CourseFinishScreen } from '../../../components/CourseFinishScreen';
import { MiniProjectForm } from '../../../components/MiniProjectForm';
import { previewProps } from '../../../lib/courseLanding';
import { learningPath } from '../../../lib/shiksha/learningPath';

const CourseLearnPage = ({
  course: initialCourse,
  meta,
  slug,
  seoMeta,
  currentChapterId,
  previewToken,
}: CoursePageProps) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();
  const [justFinished, setJustFinished] = useState(false);
  const [course, setCourse] = useState(initialCourse);
  const [isEnrolled, setIsEnrolled] = useState(
    initialCourse?.isEnrolled || false,
  );
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [chapters, setChapters] = useState(initialCourse?.chapters || []);
  const firstChapterId = chapters?.[0]?._id?.toString() || '';

  // Resolve the chapter from the URL, falling back to the canonical first
  // chapter so an unknown id never selects (or reports feedback against) a
  // chapter that does not exist.
  const resolveChapterId = (candidate?: string) =>
    candidate && chapters.some((c) => c._id.toString() === candidate)
      ? candidate
      : firstChapterId;

  const activeParamChapterId = resolveChapterId(
    (router.query.chapterId as string) || currentChapterId,
  );

  const [currentChapterIdState, setCurrentChapterIdState] =
    useState(activeParamChapterId);
  const [chapterContent, setChapterContent] = useState<string>(
    chapters.find((c) => c._id.toString() === activeParamChapterId)?.content ||
      meta ||
      '',
  );
  const [isChapterCompleted, setIsChapterCompleted] = useState(
    chapters.find((c) => c._id.toString() === activeParamChapterId)
      ?.isCompleted,
  );

  const [pendingChapterIds, setPendingChapterIds] = useState<string[]>([]);
  const [failedChapterIds, setFailedChapterIds] = useState<string[]>([]);
  const [enrollmentError, setEnrollmentError] = useState(false);
  const [isGeneratingCertificate, setIsGeneratingCertificate] = useState(false);
  const [certificateId, setCertificateId] = useState(
    initialCourse?.certificateId,
  );

  const [showChapterFeedback, setShowChapterFeedback] = useState(false);
  const [projectAward, setProjectAward] = useState<number>();
  const [showCourseFeedback, setShowCourseFeedback] = useState(false);
  const contentSectionRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLElement>(null);
  const focusContentOnDrawerCloseRef = useRef(false);
  const courseCompletionFeedbackShown = useRef(
    initialCourse?.isCompleted ?? false,
  );
  const courseCompletionCelebrationShown = useRef(
    initialCourse?.isCompleted ?? false,
  );
  const certificateRequest = useRef<Promise<boolean> | null>(null);

  const { user, loading, isAuth } = useUser();
  const isLocked = !isEnrolled;
  const isPaidCourse = Boolean(course?.access?.isPaid);
  const hasFullAccess = Boolean(course?.access?.hasFullAccess);
  const lockedChapterIds = useMemo(
    () => course?.access?.lockedStepIds ?? [],
    [course?.access?.lockedStepIds],
  );
  const previewChapterIds = useMemo(
    () =>
      isPaidCourse && !hasFullAccess
        ? chapters
            .filter((chapter) => chapter.isFreePreview)
            .map((chapter) => chapter._id.toString())
        : [],
    [chapters, isPaidCourse, hasFullAccess],
  );
  const isCurrentChapterLocked =
    isEnrolled && lockedChapterIds.includes(currentChapterIdState);

  // Step content only arrives for steps this learner can open, so after
  // enrolling the page is re-fetched from the server to receive it.
  const refreshCourseAccess = useCallback(() => {
    void router.replace(router.asPath, undefined, { scroll: false });
  }, [router]);

  const rawSlug =
    (router.query.courseSlug as string) || slug || course?.slug || '';
  const cleanSlug = rawSlug.replace(/^\/?(shiksha\/)?/, '');
  const path = learningPath(cleanSlug, chapters);
  const { totalRequired: totalChapters, completedRequired: completedChapters } =
    path;
  const isCourseCompleted =
    !previewToken && isEnrolled && path.isCourseComplete;
  const showFinish =
    isCourseCompleted && (justFinished || router.query.finish === '1');
  const courseOverviewHref = previewToken
    ? routes.coursePreview(course._id, previewToken)
    : routes.courseLanding(cleanSlug);
  const getChapterHref = (chapterId: string) =>
    `${routes.courseLearn(cleanSlug)}?chapterId=${encodeURIComponent(chapterId)}${previewToken ? `&preview=${encodeURIComponent(previewToken)}` : ''}`;
  const isDataLoading = !course || chapters.length === 0;

  const currentChapter = chapters.find(
    (c) => c._id.toString() === currentChapterIdState,
  );

  // MDX steps arrive compiled by the API; Markdown steps keep today's renderer.
  const currentCompiled =
    currentChapter?.contentFormat === 'MDX'
      ? currentChapter.compiled
      : undefined;
  const reportedCompileFailures = useRef(new Set<string>());

  useEffect(() => {
    if (!currentCompiled || currentCompiled.ok) return;
    if (reportedCompileFailures.current.has(currentChapterIdState)) return;
    reportedCompileFailures.current.add(currentChapterIdState);
    captureException(new Error('Stored Shiksha step failed to compile'), {
      tags: { section: 'shiksha', flow: 'step_content' },
      extra: {
        courseId: course?._id,
        stepId: currentChapterIdState,
        error: 'error' in currentCompiled ? currentCompiled.error : undefined,
      },
    });
  }, [course?._id, currentChapterIdState, currentCompiled]);

  // Pending and failed state belong to the chapter being saved, so an in-flight
  // save on one chapter never disables the control on another.
  const isCurrentChapterPending = pendingChapterIds.includes(
    currentChapterIdState,
  );
  const hasCurrentChapterFailed = failedChapterIds.includes(
    currentChapterIdState,
  );

  // Sync router query changes
  useEffect(() => {
    const qId = (router.query.chapterId as string) || '';
    const resolvedId = chapters.some((c) => c._id.toString() === qId)
      ? qId
      : firstChapterId;
    const found = chapters.find((c) => c._id.toString() === resolvedId);

    if (found) {
      setCurrentChapterIdState(resolvedId);
      setChapterContent(found.content);
      setIsChapterCompleted(found.isCompleted);
    }
  }, [router.query.chapterId, chapters, firstChapterId]);

  const { mutateAsync: makeRequest } = useMutation({
    mutationFn: (params: Parameters<typeof sendRequest>[0]) =>
      sendRequest(params),
    onSuccess: (response) => {
      if (response?.status !== true) return;
      void queryClient.invalidateQueries({ queryKey: ['shiksha'] });
      if (reducedMotion || response.data?.type === 'SHIKSHA') {
        void queryClient.invalidateQueries({ queryKey: ['gamification'] });
      }
    },
  });
  const { triggerGamifiedAction } = useGamifiedAction();
  const { celebrate } = useGamificationFeedback();

  // Generate certificate if needed
  const generateCertificateIfNeeded =
    useCallback(async (): Promise<boolean> => {
      if (
        !isCourseCompleted ||
        certificateId ||
        loading ||
        !isAuth ||
        !user?.id
      ) {
        return false;
      }

      if (certificateRequest.current) return certificateRequest.current;

      setIsGeneratingCertificate(true);
      let certificateWasReturned = false;
      const request = makeRequest({
        method: 'POST',
        url: routes.api.certificate,
        body: {
          type: 'SHIKSHA',
          programId: course._id,
        },
      })
        .then((response) => {
          const { status, data, message } = response || {};
          if (status !== true || !data?._id) {
            captureException(
              new Error(message || 'Failed to generate certificate'),
              {
                tags: { section: 'shiksha', flow: 'certificate_generation' },
                extra: { courseId: course._id, userId: user?.id, status },
              },
            );
            return false;
          }

          setCertificateId(data._id);
          certificateWasReturned = true;
          return message !== 'Certificate already exists';
        })
        .catch((error) => {
          captureException(
            error instanceof Error ? error : new Error(String(error)),
            {
              tags: { section: 'shiksha', flow: 'certificate_generation' },
              extra: { courseId: course._id, userId: user?.id },
            },
          );
          return false;
        })
        .finally(() => {
          setIsGeneratingCertificate(false);
          if (!certificateWasReturned) certificateRequest.current = null;
        });

      certificateRequest.current = request;
      return request;
    }, [
      isCourseCompleted,
      certificateId,
      loading,
      isAuth,
      course._id,
      makeRequest,
      user?.id,
    ]);

  useEffect(() => {
    const targetChapter = chapters.find(
      (c) => c._id.toString() === currentChapterIdState,
    );
    setIsChapterCompleted(targetChapter?.isCompleted);

    if (targetChapter) {
      setChapterContent(targetChapter.content);
    }

    if (isCourseCompleted) {
      if (!courseCompletionFeedbackShown.current) {
        courseCompletionFeedbackShown.current = true;
        setShowChapterFeedback(true);
        setJustFinished(true);
        mainContentRef.current?.focus();
      }

      void generateCertificateIfNeeded().then((certificateWasCreated) => {
        if (
          !certificateWasCreated ||
          courseCompletionCelebrationShown.current
        ) {
          return;
        }

        courseCompletionCelebrationShown.current = true;
        void triggerGamifiedAction({
          gamificationAction: reducedMotion
            ? undefined
            : 'COMPLETE_COURSE_CERTIFICATE',
          analytics: {
            event: ANALYTICS_EVENTS.COURSE_COMPLETE,
            params: {
              course_id: course._id,
              course_name: course.name,
              total_chapters: chapters.length,
              source: 'shiksha_learn',
            },
          },
          celebrationType: 'achievement',
          customMessage: 'Congratulations! Course completed!',
        });
      });
    } else {
      setShowChapterFeedback(false);
      setJustFinished(false);
    }
  }, [
    isCourseCompleted,
    chapters,
    course._id,
    course.name,
    currentChapterIdState,
    generateCertificateIfNeeded,
    reducedMotion,
    triggerGamifiedAction,
  ]);

  const handleChapterClick = (content: string, chapterId: string) => {
    if (!isLocked) {
      setProjectAward(undefined);
      setJustFinished(false);
      setChapterContent(content);
      setCurrentChapterIdState(chapterId);
      setIsMobileSidebarOpen(false);

      trackEvent(ANALYTICS_EVENTS.COURSE_CHAPTER_START, {
        course_id: course._id,
        chapter_id: chapterId,
        source: 'shiksha_learn',
      });
    }
  };

  const handleFeedbackComplete = () => {
    setShowChapterFeedback(false);
  };

  const toggleCompletion = useCallback(
    async (chapterId: string) => {
      if (!isEnrolled || !chapterId) return;

      // Capture the chapter identity and the target state at click time so a
      // response can never be applied to whichever chapter is selected later.
      const targetChapter = chapters.find(
        (c) => c._id.toString() === chapterId,
      );
      if (!targetChapter) return;
      const newCompletionStatus = !targetChapter.isCompleted;

      setPendingChapterIds((prev) =>
        prev.includes(chapterId) ? prev : [...prev, chapterId],
      );
      setFailedChapterIds((prev) => prev.filter((id) => id !== chapterId));

      try {
        const response = await makeRequest({
          method: 'PATCH',
          url: routes.api.markCourseChapterAsCompleted,
          body: {
            userId: user?.id,
            courseId: course._id,
            chapterId,
            isCompleted: newCompletionStatus,
          },
        });

        // `sendRequest` resolves with the error payload instead of throwing,
        // so the response envelope is the only reliable success signal.
        if (response?.status !== true) {
          throw new Error(
            `Chapter completion save rejected for chapter ${chapterId}`,
          );
        }

        if (newCompletionStatus) {
          if (!reducedMotion)
            celebrate(response?.gamification, {
              message: 'Chapter completed! Keep learning!',
            });
          trackEvent(ANALYTICS_EVENTS.COURSE_CHAPTER_COMPLETE, {
            course_id: course._id,
            chapter_id: chapterId,
            source: 'shiksha_learn',
          });
        }

        setChapters((prevChapters) =>
          prevChapters.map((ch) =>
            ch._id.toString() === chapterId
              ? { ...ch, isCompleted: newCompletionStatus }
              : ch,
          ),
        );
      } catch (error) {
        // Never surface raw server text to the learner — log it instead.
        captureException(
          error instanceof Error ? error : new Error(String(error)),
          {
            tags: { section: 'shiksha', flow: 'chapter_completion' },
            extra: {
              courseId: course._id,
              chapterId,
              userId: user?.id,
              isCompleted: newCompletionStatus,
            },
          },
        );
        setFailedChapterIds((prev) =>
          prev.includes(chapterId) ? prev : [...prev, chapterId],
        );
      } finally {
        setPendingChapterIds((prev) => prev.filter((id) => id !== chapterId));
      }
    },
    [
      celebrate,
      chapters,
      course._id,
      isEnrolled,
      makeRequest,
      reducedMotion,
      user?.id,
    ],
  );

  const { enroll, isEnrolling } = useTrackEnrollment({
    id: course?._id ?? '',
    name: course?.name ?? '',
    trackType: 'course',
  });

  const handleInContentEnroll = useCallback(async () => {
    setEnrollmentError(false);

    const didEnroll = await enroll();
    if (!didEnroll) {
      setEnrollmentError(true);
      return;
    }

    setIsEnrolled(true);
    refreshCourseAccess();
  }, [enroll, refreshCourseAccess]);

  // Strip leading # heading from markdown if present to prevent double duplicate title
  const displayContent = useMemo(() => {
    if (!chapterContent) return '';
    return chapterContent.replace(/^#+\s+[^\n]+\n*/, '').trim();
  }, [chapterContent]);

  if (!course) return null;

  return (
    <Fragment>
      <SEO seoMeta={seoMeta} appId='platform' />
      {previewToken && (
        <p className='bg-amber-100 p-3 text-center text-amber-950'>
          Preview, not published
        </p>
      )}
      <div className='bg-background min-h-screen font-body text-foreground'>
        {/* Practice Hero Section */}
        <SheetHeroContainer
          id={course._id ?? ''}
          name={course.name ?? ''}
          isEnrolled={isEnrolled}
          isPremium={false}
          trackType='course'
          backHref={courseOverviewHref}
          backText='Back to Overview'
          showSiteSearch
          onEnrollSuccess={() => {
            setIsEnrolled(true);
            refreshCourseAccess();
          }}
        />

        {isDataLoading && (
          <div className='w-full max-w-[1536px] mx-auto px-4 py-16 text-center'>
            <div className='inline-flex items-center justify-center gap-3 bg-card border border-border px-6 py-4 rounded-xl shadow-xs'>
              <LoadingSpinner height={6} width={6} />
              <Text
                level='p'
                className='text-muted-foreground font-medium text-sm'
              >
                Loading course content...
              </Text>
            </div>
          </div>
        )}

        {!isDataLoading && (
          <div
            id='course-content'
            className='w-full max-w-[1536px] mx-auto px-3.5 sm:px-6 lg:px-8 xl:px-12 py-3 sm:py-6 font-primary'
            ref={contentSectionRef}
          >
            {/* Mobile Chapters Drawer (dialog-based, keyboard accessible) */}
            <Sheet
              open={isMobileSidebarOpen}
              onOpenChange={setIsMobileSidebarOpen}
            >
              <SheetTrigger asChild>
                <button
                  aria-label={`View Chapters (${chapters.length})`}
                  className='fixed left-0 top-1/2 -translate-y-1/2 z-30 lg:hidden bg-primary text-white font-medium py-2 pl-2 pr-2.5 rounded-r-full shadow-lg flex items-center gap-1.5 text-xs hover:bg-primary/90 active:scale-95 transition-all cursor-pointer'
                >
                  <List className='w-3.5 h-3.5 text-white' />
                  <span className='text-[11px] font-semibold tracking-wide'>
                    Chapters ({chapters.length})
                  </span>
                </button>
              </SheetTrigger>

              <SheetContent
                side='left'
                aria-label='Chapters'
                className='w-[85%] max-w-[340px] sm:max-w-[340px] bg-white text-gray-900 border-r border-gray-200 p-4 shadow-2xl flex flex-col gap-3 lg:hidden'
                onCloseAutoFocus={(event) => {
                  if (!focusContentOnDrawerCloseRef.current) return;
                  focusContentOnDrawerCloseRef.current = false;
                  event.preventDefault();
                  mainContentRef.current?.focus();
                }}
              >
                <div className='flex items-center justify-between pb-3 border-b border-gray-100 bg-white'>
                  <div className='flex items-center gap-2'>
                    <SheetTitle className='font-semibold text-base text-gray-900'>
                      Chapters
                    </SheetTitle>
                    <span className='text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-primary border border-red-200/60'>
                      {chapters.length} chapters
                    </span>
                  </div>
                </div>

                {!isLocked && (
                  <div className='pb-2 bg-white'>
                    {totalChapters === 0 ? (
                      <p>No required steps</p>
                    ) : (
                      <LinerProgressBar
                        completedChapters={completedChapters}
                        totalChapters={totalChapters}
                      />
                    )}
                  </div>
                )}

                <LearningChapterList
                  chapters={chapters}
                  currentChapterId={currentChapterIdState}
                  isLocked={isLocked}
                  lockedChapterIds={lockedChapterIds}
                  previewChapterIds={previewChapterIds}
                  href={({ _id }) => getChapterHref(_id?.toString() ?? '')}
                  onChapterSelect={(content, chapterId) => {
                    handleChapterClick(content, chapterId);
                    focusContentOnDrawerCloseRef.current = true;
                    setIsMobileSidebarOpen(false);
                  }}
                  className='gap-1.5 flex-1 overflow-y-auto pt-1 pr-1 custom-scrollbar scroll-smooth bg-white'
                />
              </SheetContent>
            </Sheet>

            <div className='flex flex-col lg:flex-row gap-4 lg:gap-6 items-start'>
              {/* Desktop Left Sidebar (Chapters Navigation) */}
              <aside className='hidden lg:flex w-full lg:w-[320px] xl:w-[360px] shrink-0 self-start sticky top-6 max-h-[calc(100vh-3rem)] bg-card border border-border/70 rounded-2xl p-4 sm:p-5 shadow-xs flex-col gap-3 overflow-hidden'>
                <div className='w-full sticky top-0 bg-card z-10 pb-3 border-b border-border/60 space-y-2'>
                  <div className='flex items-center justify-between'>
                    <h2 className='font-semibold text-base sm:text-lg text-foreground'>
                      Chapters
                    </h2>
                    <span className='text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20'>
                      {chapters.length} chapters
                    </span>
                  </div>
                  {!isLocked &&
                    (totalChapters === 0 ? (
                      <p>No required steps</p>
                    ) : (
                      <LinerProgressBar
                        completedChapters={completedChapters}
                        totalChapters={totalChapters}
                      />
                    ))}
                </div>

                {/* Chapter List */}
                <LearningChapterList
                  chapters={chapters}
                  currentChapterId={currentChapterIdState}
                  isLocked={isLocked}
                  lockedChapterIds={lockedChapterIds}
                  previewChapterIds={previewChapterIds}
                  href={({ _id }) => getChapterHref(_id?.toString() ?? '')}
                  onChapterSelect={handleChapterClick}
                  className='gap-1.5 flex-1 overflow-y-auto pt-1 pr-1 custom-scrollbar scroll-smooth'
                />

                {/* Bottom Banners */}
                {!isLocked && !previewToken && (
                  <div className='pt-3 border-t border-border/60 space-y-2'>
                    <CertificateBanner
                      backgroundColor={
                        isCourseCompleted ? 'bg-purple-600' : 'bg-purple-400'
                      }
                      heading={
                        isGeneratingCertificate
                          ? 'Generating Certificate...'
                          : isCourseCompleted
                            ? 'Your certificate'
                            : 'Certificate Locked'
                      }
                      icon={isCourseCompleted ? FaTrophy : FaLock}
                      isLocked={!isCourseCompleted || isGeneratingCertificate}
                      subtext={
                        isGeneratingCertificate
                          ? 'Generating your verified certificate...'
                          : isCourseCompleted
                            ? 'Download your course certificate'
                            : 'Complete all required steps to unlock'
                      }
                      onClick={() => {
                        if (isCourseCompleted)
                          void router.push(path.finishHref);
                      }}
                    />

                    {isCourseCompleted && (
                      <ActionBanner
                        backgroundColor='bg-blue-400'
                        heading='Start Interview Prep'
                        icon={FaTrophy}
                        isLocked={false}
                        subtext='Prepare for coding interviews next'
                        onClick={() => {
                          router.push(routes.interviewPrep);
                        }}
                      />
                    )}
                  </div>
                )}
              </aside>

              {/* Main Content Viewer */}
              <main
                id='chapter-content'
                ref={mainContentRef}
                tabIndex={-1}
                className='flex-1 w-full bg-transparent lg:bg-card border-none lg:border lg:border-border/70 rounded-none lg:rounded-2xl p-0 sm:p-4 lg:p-10 shadow-none lg:shadow-xs min-h-[500px] focus:outline-none'
              >
                {showFinish && projectAward && (
                  <p
                    role='status'
                    className='mb-3 font-semibold text-emerald-700'
                  >
                    Mini Project completed! +{projectAward} points
                  </p>
                )}
                {showFinish ? (
                  <CourseFinishScreen
                    name={course.name ?? ''}
                    path={path}
                    certificateId={certificateId}
                    generating={isGeneratingCertificate || loading}
                    retry={() => void generateCertificateIfNeeded()}
                  />
                ) : isLocked ? (
                  <div className='w-full space-y-5'>
                    <div>
                      <h2 className='font-headings font-bold text-2xl text-foreground mb-3'>
                        Course Overview
                      </h2>
                      <div className='prose prose-slate max-w-none text-muted-foreground'>
                        <InterviewSheetMDXRenderer
                          mdxSource={course.meta || ''}
                          theme='light'
                        />
                      </div>
                    </div>

                    <div className='rounded-xl border border-border bg-card p-5 shadow-xs space-y-3'>
                      <div className='flex items-center gap-2 text-foreground font-bold text-base font-headings'>
                        <FaLock className='text-primary' />
                        <span>🚀 Unlock Full Course Access</span>
                      </div>
                      <p className='text-xs sm:text-sm text-muted-foreground leading-relaxed'>
                        {isPaidCourse
                          ? 'Enroll for free to read the preview chapters. Unlock the full course whenever you are ready.'
                          : 'This course is completely free. Click below to enroll and track your chapter completions.'}
                      </p>
                      <Button
                        text={
                          isEnrolling
                            ? 'Enrolling...'
                            : isPaidCourse
                              ? 'Enroll free to preview'
                              : 'Enroll in Course'
                        }
                        variant='PRIMARY'
                        className='w-fit px-6 py-2.5 rounded-lg font-semibold shadow-xs mt-2'
                        isLoading={isEnrolling}
                        onClick={handleInContentEnroll}
                      />
                      {enrollmentError && (
                        <div
                          role='alert'
                          aria-live='assertive'
                          className='rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs sm:text-sm text-destructive'
                        >
                          We couldn&apos;t enroll you in this course. Please
                          check your connection and try again.
                        </div>
                      )}
                    </div>
                  </div>
                ) : isCurrentChapterLocked ? (
                  <LockedStepCard
                    courseId={course._id}
                    stepName={currentChapter?.name}
                    price={course.price}
                    compareAtPrice={course.compareAtPrice}
                    featuredCoupon={course.featuredCoupon}
                    nextHref={getChapterHref(currentChapterIdState)}
                  />
                ) : (
                  <div className='w-full space-y-4 font-primary'>
                    {currentChapter && (
                      <div className='pb-3.5 border-b border-border/80 mb-4'>
                        <span className='text-[11px] font-bold text-primary uppercase tracking-wider bg-primary/10 px-2.5 py-0.5 rounded-md'>
                          {currentChapter.type === 'MINI_PROJECT'
                            ? 'Mini Project'
                            : 'CHAPTER'}{' '}
                          {chapters.findIndex(
                            (c) => c._id.toString() === currentChapterIdState,
                          ) + 1}
                        </span>
                        <h1 className='text-xl sm:text-2xl font-semibold tracking-tight text-foreground mt-2'>
                          {currentChapter.name || currentChapter.title}
                        </h1>
                      </div>
                    )}

                    <div className='w-full'>
                      {currentCompiled ? (
                        currentCompiled.ok &&
                        currentCompiled.compiled.format === 'MDX' ? (
                          <StepContent compiled={currentCompiled.compiled} />
                        ) : (
                          <StepContentUnavailable />
                        )
                      ) : (
                        <InterviewSheetMDXRenderer
                          mdxSource={displayContent}
                          theme='light'
                        />
                      )}
                    </div>

                    {!previewToken &&
                      (currentChapter?.type === 'MINI_PROJECT' ? (
                        <MiniProjectForm
                          key={currentChapterIdState}
                          step={currentChapter}
                          onSave={async (repoUrl, liveUrl) => {
                            const stepId = currentChapterIdState;
                            const response = await makeRequest({
                              method: 'PUT',
                              url: routes.api.submitMiniProject,
                              body: {
                                courseId: course._id,
                                stepId,
                                repoUrl,
                                liveUrl,
                              },
                            });
                            if (!response?.status || !response.data?.submission)
                              throw new Error('Submission rejected');
                            const { submission, solutionUrl } = response.data;
                            const earned = toGamificationSummary(
                              response.gamification,
                            )?.pointsEarned;
                            if (
                              response.data.isCompleted &&
                              earned &&
                              earned > 0
                            )
                              setProjectAward(earned);
                            setChapters((previous) =>
                              previous.map((step) =>
                                step._id.toString() === stepId
                                  ? {
                                      ...step,
                                      submission,
                                      solutionUrl,
                                      isCompleted: true,
                                    }
                                  : step,
                              ),
                            );
                            if (response.gamification && !reducedMotion)
                              celebrate(response.gamification, {
                                message: 'Mini Project completed!',
                              });
                          }}
                        />
                      ) : (
                        <div className='mt-5 pt-4 border-t border-border/80 w-full flex flex-wrap items-center gap-3'>
                          <Button
                            className='w-auto self-start py-2.5 px-6 rounded-xl font-semibold text-xs sm:text-sm text-white bg-primary hover:bg-primary/90 shadow-xs cursor-pointer'
                            isLoading={isCurrentChapterPending}
                            active={isEnrolled}
                            text={
                              isCurrentChapterPending
                                ? 'Marking...'
                                : !isEnrolled
                                  ? 'Enroll to Mark Complete'
                                  : isChapterCompleted
                                    ? 'Completed'
                                    : 'Mark As Completed'
                            }
                            variant={
                              isChapterCompleted
                                ? 'SUCCESS'
                                : !isEnrolled
                                  ? 'SECONDARY'
                                  : isCurrentChapterPending
                                    ? 'SECONDARY'
                                    : 'PRIMARY'
                            }
                            onClick={() =>
                              toggleCompletion(currentChapterIdState)
                            }
                          />
                        </div>
                      ))}

                    {hasCurrentChapterFailed && (
                      <div
                        role='alert'
                        aria-live='assertive'
                        className='w-full rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 flex flex-wrap items-center gap-3'
                      >
                        <p className='text-xs sm:text-sm text-destructive flex-1 min-w-[220px]'>
                          We couldn&apos;t save your progress for this chapter.
                          Your last saved progress is unchanged.
                        </p>
                        <Button
                          className='w-auto py-2 px-4 rounded-lg font-semibold text-xs sm:text-sm'
                          variant='OUTLINE'
                          text='Retry'
                          isLoading={isCurrentChapterPending}
                          onClick={() =>
                            toggleCompletion(currentChapterIdState)
                          }
                        />
                      </div>
                    )}
                  </div>
                )}
              </main>
            </div>
          </div>
        )}

        {showChapterFeedback && (
          <FeedbackPopup
            refId={currentChapterIdState}
            type='SHIKSHA_CHAPTER'
            onSubmit={handleFeedbackComplete}
          />
        )}

        {showCourseFeedback && (
          <FeedbackPopup refId={course._id} type='SHIKSHA_COURSE' />
        )}

        {/* Per-chapter feedback widget */}
        {currentChapterIdState &&
          isEnrolled &&
          !showFinish &&
          !previewToken && (
            <ContentFeedbackWidget
              contentType='SHIKSHA_CHAPTER'
              contentId={currentChapterIdState}
              title='Rate this chapter'
              meta={{
                courseId: course._id.toString(),
                courseName: course.name || course.title || '',
                chapterId: currentChapterIdState,
                chapterName:
                  chapters.find(
                    (c) => c._id.toString() === currentChapterIdState,
                  )?.name || '',
              }}
              theme='light'
            />
          )}
      </div>
    </Fragment>
  );
};

export const getServerSideProps = (context: GetServerSidePropsContext) =>
  context.query.preview === undefined
    ? getCoursePageProps(context)
    : previewProps(context, 'learn');

// Client-side navigation to another course (e.g. a Site Search result) reuses this route's
// component, so key it by the course, and by what the learner can open, to reset the state
// seeded from props when either changes (e.g. after enrolling).
const CourseLearnRoute = (props: CoursePageProps) => {
  const access = props.course?.access;
  const accessKey = `${access?.isEnrolled ?? false}:${access?.lockedStepIds?.length ?? 0}`;
  return (
    <CourseLearnPage
      key={`${props.slug}:${accessKey}:${Boolean(props.previewToken)}`}
      {...props}
    />
  );
};

export default CourseLearnRoute;
