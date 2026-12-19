import {
  apiStatusCodes,
  envConfig,
  isCourseTheme,
  isPaidCourse,
  routes,
  validateCourseLanding,
} from '@tbe/constants';
import type { LandingCourse } from '@tbe/types';
import { getPreFetchProps, isProgramActive } from '@tbe/utils';
import type { GetServerSidePropsContext, GetStaticPropsContext } from 'next';

type CourseRead = LandingCourse & { status?: string; liveOn: string };

async function readCourse(path: string, preview?: string) {
  const origin =
    envConfig.API_URL || process.env.API_URL || 'http://localhost:3004/api/v1';
  const response = await fetch(`${origin.replace(/\/+$/, '')}${path}`, {
    credentials: 'omit',
    cache: 'no-store',
    headers: preview ? { 'x-course-preview': preview } : {},
  });
  if (response.status === apiStatusCodes.NOT_FOUND) return null;
  if (!response.ok) throw new Error('Course API unavailable');
  const body: { status: boolean; data?: CourseRead } = await response.json();
  return body.status && body.data ? body.data : null;
}

export function landingSnapshot(raw: CourseRead): LandingCourse {
  const chapters = (raw.chapters ?? []).map((step) => ({
    _id: String(step._id),
    name: step.name,
    type: step.type ?? 'CHAPTER',
    isOptional: step.isOptional ?? step.type === 'MINI_PROJECT',
    ...(step.key && { key: step.key }),
    ...(step.durationMinutes && { durationMinutes: step.durationMinutes }),
    isFreePreview: step.isFreePreview === true,
  }));
  const parsed = validateCourseLanding(raw.landing ?? {});
  return {
    _id: String(raw._id),
    slug: raw.slug,
    name: raw.name,
    isPaid: isPaidCourse(raw),
    isEnrolled: false,
    description: raw.description ?? '',
    coverImageURL: raw.coverImageURL ?? '',
    price: raw.price ?? 0,
    compareAtPrice: raw.compareAtPrice ?? null,
    contentVersion: raw.contentVersion ?? 0,
    theme: isCourseTheme(raw.theme) ? raw.theme : 'aurora',
    landing: parsed.ok ? parsed.value : {},
    chapters,
    access: {
      isPaid: isPaidCourse(raw),
      isEnrolled: false,
      hasFullAccess: false,
      fullAccessReason: null,
      lockedStepIds: chapters.map((step) => step._id),
    },
  };
}

async function courseMeta(course: CourseRead, preview = false) {
  const { props } = await getPreFetchProps({ slug: routes.shiksha });
  if (!props) throw new Error('Missing Shiksha SEO defaults');
  return {
    ...props.seoMeta,
    title: `${course.name} | Shiksha | The Boring Education`,
    description: course.description ?? '',
    url: routes.courseLanding(course.slug),
    image: course.landing?.hero?.heroImageUrl || course.coverImageURL || '',
    ...(preview && { robots: 'noindex, nofollow' }),
  };
}

export async function staticLandingProps({ params }: GetStaticPropsContext) {
  const slug = params?.courseSlug;
  const missing = { notFound: true as const, revalidate: 600 };
  if (!slug || typeof slug !== 'string') return missing;
  const raw = await readCourse(routes.api.courseBySlugWithUser(slug));
  if (
    !raw ||
    raw.slug !== slug ||
    (raw.status && raw.status !== 'PUBLISHED') ||
    !isProgramActive(raw.liveOn)
  )
    return missing;
  return {
    props: {
      slug,
      course: landingSnapshot(raw),
      seoMeta: await courseMeta(raw),
    },
    revalidate: 600,
  };
}

export async function previewProps(
  { res, query, params }: GetServerSidePropsContext,
  page: 'landing' | 'learn',
) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const token = page === 'landing' ? query.token : query.preview;
  const key = page === 'landing' ? params?.courseId : params?.courseSlug;
  const missing = { notFound: true as const };
  if (!key || typeof key !== 'string' || typeof token !== 'string' || !token)
    return missing;
  const path =
    page === 'landing'
      ? routes.api.courseById(key)
      : routes.api.courseBySlugWithUser(key);
  const raw = await readCourse(path, token);
  if (
    !raw ||
    raw.access?.lockedStepIds.length !== 0 ||
    (page === 'landing' ? raw._id : raw.slug) !== key
  )
    return missing;
  const base = {
    slug: raw.slug,
    previewToken: token,
    seoMeta: await courseMeta(raw, true),
  };
  const course = page === 'landing' ? landingSnapshot(raw) : raw;
  return {
    props: {
      ...base,
      course: {
        ...course,
        isEnrolled: true,
        access: {
          ...course.access,
          isEnrolled: true,
          hasFullAccess: true,
          lockedStepIds: [],
        },
      },
      currentChapterId:
        raw.chapters.find((step) => step._id === query.chapterId)?._id ??
        raw.chapters[0]?._id ??
        '',
      meta: '',
    },
  };
}
