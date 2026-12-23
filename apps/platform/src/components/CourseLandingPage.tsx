import { ANALYTICS_EVENTS, trackEvent } from '@tbe/analytics';
import {
  CourseOffer,
  LandingActions,
  LandingCurriculum,
  LandingHero,
  LandingProjects,
  LandingReveal,
  LandingRoot,
  LandingStory,
  SEO,
  useCurrentOffer,
  useTrackEnrollment,
} from '@tbe/components';
import { buildLandingView, routes } from '@tbe/constants';
import { useUser } from '@tbe/hooks';
import type { LandingPageProps } from '@tbe/interface';
import { useQuery, useQueryClient } from '@tbe/query';
import type { LandingCourse } from '@tbe/types';
import { sendRequest } from '@tbe/utils';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const CourseLandingPage = ({
  course: initial,
  seoMeta,
  previewToken,
}: LandingPageProps) => {
  const { user, isAuth, loading } = useUser();
  const client = useQueryClient();
  const queryKey = ['shiksha-course-access', initial._id];
  const viewer = isAuth ? user?.id : null;
  const query = useQuery({
    queryKey,
    enabled: !previewToken && !loading,
    staleTime: 5 * 60 * 1000,
    refetchOnMount: 'always',
    queryFn: async () => {
      const response = await sendRequest({
        method: 'GET',
        url: routes.api.courseById(initial._id),
      });
      const data = response.data as LandingCourse | undefined;
      if (!response.status || !data?.access)
        throw new Error('Access unavailable');
      return {
        viewer,
        access: data.access,
        featuredCoupon: data.featuredCoupon ?? null,
        price: data.price ?? 0,
        compareAtPrice: data.compareAtPrice ?? null,
        completed: data.chapters
          .filter((step) => step.isCompleted)
          .map((step) => step._id),
      };
    },
  });
  const wrongViewer = query.data && query.data.viewer !== viewer;
  useEffect(() => {
    if (!loading && !previewToken && wrongViewer) void query.refetch();
  }, [loading, previewToken, wrongViewer, viewer, query.refetch]);
  const state =
    !previewToken && !wrongViewer && !loading ? query.data : undefined;
  const featuredCoupon = useCurrentOffer(state?.featuredCoupon);
  const course: LandingCourse = state
    ? {
        ...initial,
        access: state.access,
        featuredCoupon,
        price: state.price,
        compareAtPrice: state.compareAtPrice,
        chapters: initial.chapters.map((step) => ({
          ...step,
          isCompleted: state.completed.includes(step._id),
        })),
      }
    : initial;
  const { enroll, isEnrolling } = useTrackEnrollment({
    id: course._id,
    name: course.name,
    trackType: 'course',
  });
  const [failed, setFailed] = useState(false);
  const onEnroll = async () => {
    setFailed(false);
    try {
      if (!(await enroll())) return setFailed(true);
      await client.invalidateQueries({ queryKey });
    } catch {
      setFailed(true);
    }
  };
  const tracked = useRef<string>();
  useEffect(() => {
    if (previewToken || tracked.current === initial._id) return;
    tracked.current = initial._id;
    const price = initial.price ?? 0;
    trackEvent(ANALYTICS_EVENTS.VIEW_ITEM, {
      currency: 'INR',
      value: price,
      source: 'course_landing',
      items: [
        {
          item_id: initial._id,
          item_name: initial.name,
          item_category: 'SHIKSHA',
          price,
          quantity: 1,
        },
      ],
    });
  }, [initial, previewToken]);

  const view = buildLandingView(course, course.featuredCoupon);
  const overview = routes.courseLanding(course.slug);
  const learnHref =
    routes.courseLearn(course.slug) +
    (previewToken ? `?preview=${encodeURIComponent(previewToken)}` : '');
  const required = course.chapters.filter((step) => !step.isOptional);
  const projects = course.chapters.filter(
    (step) => step.type === 'MINI_PROJECT',
  );
  const next =
    required.find((step) => !step.isCompleted) ??
    projects.find((step) => !step.isCompleted);
  const complete =
    required.length > 0 && required.every((step) => step.isCompleted);
  const finishHref = `${learnHref}?finish=1`;
  const resumeHref = next
    ? `${learnHref}?chapterId=${encodeURIComponent(next._id)}`
    : finishHref;
  const offer = (
    <div className='space-y-3'>
      <CourseOffer
        themed
        price={view.hero.price}
        compareAtPrice={view.hero.compareAtPrice}
        featuredCoupon={featuredCoupon}
      />
      {!previewToken && query.isError ? (
        <button type='button' onClick={() => void query.refetch()}>
          Could not check course access. Retry
        </button>
      ) : (
        <LandingActions
          course={course}
          learnHref={state?.access.hasFullAccess ? resumeHref : learnHref}
          onEnroll={onEnroll}
          loginHref={
            !previewToken && !isAuth
              ? `${routes.login}?redirect=${encodeURIComponent(overview)}`
              : undefined
          }
          loading={!previewToken && (!state || isEnrolling || query.isFetching)}
        />
      )}
      {failed && <p role='alert'>Could not enroll. Please try again.</p>}
    </div>
  );
  return (
    <>
      <SEO
        seoMeta={seoMeta}
        appId='platform'
        schema={{ type: 'Course', jsonLd: view.jsonLd }}
      />
      {previewToken && (
        <p className='bg-amber-100 p-3 text-center text-amber-950'>
          Preview, not published
        </p>
      )}
      <LandingRoot theme={view.theme}>
        <Link
          href={routes.shikshaExplore}
          className='inline-block mb-4 underline'
        >
          ← Back to Courses
        </Link>
        {view.sections.map(({ id }) => {
          switch (id) {
            case 'hero':
              return (
                <LandingHero key={id} {...view.hero}>
                  {offer}
                </LandingHero>
              );
            case 'why':
            case 'who':
            case 'outcomes':
            case 'testimonials':
            case 'faq':
              return (
                <LandingReveal key={id}>
                  <LandingStory id={id} landing={course.landing ?? {}} />
                </LandingReveal>
              );
            case 'build':
              return <LandingProjects key={id} projects={view.projects} />;
            case 'curriculum':
              return (
                <LandingReveal key={id}>
                  {state?.access.isEnrolled && (
                    <div className='mb-3 space-y-1'>
                      {projects.length > 0 && (
                        <p>
                          Projects built:{' '}
                          {projects.filter((step) => step.isCompleted).length}{' '}
                          of {projects.length}
                        </p>
                      )}
                      {complete && (
                        <a className='underline' href={finishHref}>
                          Your certificate
                        </a>
                      )}
                    </div>
                  )}
                  <LandingCurriculum
                    course={course}
                    linkComponent={Link}
                    stepHref={(stepId) =>
                      `${learnHref}${previewToken ? '&' : '?'}chapterId=${encodeURIComponent(stepId)}`
                    }
                  />
                </LandingReveal>
              );
            case 'cta':
              return (
                <LandingReveal key={id}>
                  <section
                    style={{ background: 'var(--course-wash)' }}
                    className='space-y-4 rounded-3xl p-8'
                  >
                    <h2 className='text-2xl font-bold'>{view.cta.title}</h2>
                    {view.cta.subtitle && <p>{view.cta.subtitle}</p>}
                    {offer}
                  </section>
                </LandingReveal>
              );
            default:
              return null;
          }
        })}
      </LandingRoot>
    </>
  );
};

export default CourseLandingPage;
