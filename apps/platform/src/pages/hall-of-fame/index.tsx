import { SEO, SuccessStoryCard } from '@tbe/components';
import {
  envConfig,
  HALL_OF_FAME_REVALIDATE_SECONDS,
  routes,
} from '@tbe/constants';
import type { PageProps } from '@tbe/interface';
import type { CodeContributorsResponse, PublicSuccessStory } from '@tbe/types';
import { getPreFetchProps } from '@tbe/utils';
import { Award } from 'lucide-react';
import type { GetStaticProps } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import Link from 'next/link';
import { Fragment } from 'react';

import OpenSourceEdu from '../../components/hallOfFame/OpenSourceEdu';

interface HallOfFamePageProps extends PageProps {
  stories: PublicSuccessStory[];
  /** Null when the list couldn't be loaded. */
  codeContributors: CodeContributorsResponse | null;
}

const REQUEST_TIMEOUT_MS = 8000;

/** A public Hall of Fame endpoint's data, or null when the API couldn't answer. */
const fetchFromApi = async <T,>(path: string): Promise<T | null> => {
  try {
    const response = await fetch(`${envConfig.API_URL}${path}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { status?: boolean; data?: T };
    return body.status && body.data !== undefined ? body.data : null;
  } catch {
    return null;
  }
};

const HallOfFamePage = ({
  seoMeta,
  stories,
  codeContributors,
}: HallOfFamePageProps) => (
  <Fragment>
    <SEO seoMeta={seoMeta} />
    <main className='min-h-screen w-full bg-[#FAFAFC]'>
      <section className='border-b border-zinc-100 bg-gradient-to-b from-[#FFF1F1] to-[#FAFAFC]'>
        <div className='mx-auto flex max-w-[1120px] flex-col items-center px-[20px] pb-[48px] pt-[56px] text-center'>
          <span className='inline-flex items-center gap-[6px] rounded-full border border-[#FF5757]/20 bg-white px-[12px] py-[4px] text-[12px] font-semibold text-[#E04848] shadow-sm'>
            <Award aria-hidden className='h-[14px] w-[14px]' />
            TBE Hall of Fame
          </span>
          <h1 className='mt-[16px] text-[34px] font-extrabold leading-tight tracking-tight text-zinc-900 sm:text-[44px]'>
            Real wins by <span className='text-[#FF5757]'>TBE learners</span>
          </h1>
          <p className='mt-[12px] max-w-[640px] text-[15px] leading-relaxed text-zinc-600 sm:text-[17px]'>
            Jobs, internships, hackathon wins and open-source milestones, shared
            by the learners who made them happen.
          </p>
          <Link
            className='mt-[24px] rounded-[12px] bg-[#FF5757] px-[22px] py-[12px] text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#E04848]'
            href={routes.hallOfFameShare}
          >
            Share your story
          </Link>
        </div>
      </section>

      <section
        aria-label='Success Stories'
        className='mx-auto max-w-[1120px] px-[20px] py-[48px]'
      >
        {stories.length > 0 ? (
          <ul className='grid grid-cols-1 gap-[16px] md:grid-cols-2 lg:grid-cols-3'>
            {stories.map((story) => (
              <li key={story.id}>
                <SuccessStoryCard story={story} />
              </li>
            ))}
          </ul>
        ) : (
          <p className='rounded-[16px] border border-dashed border-zinc-300 px-[20px] py-[40px] text-center text-[15px] text-zinc-600'>
            No stories yet. Be the first to share yours.
          </p>
        )}
      </section>

      <OpenSourceEdu codeContributors={codeContributors} />
    </main>
  </Fragment>
);

export const getStaticProps: GetStaticProps<HallOfFamePageProps> = async () => {
  const preFetch = await getPreFetchProps({ slug: routes.hallOfFame });
  if (!('props' in preFetch)) return preFetch;

  const [stories, codeContributors] = await Promise.all([
    fetchFromApi<PublicSuccessStory[]>(routes.api.hallOfFameStories),
    fetchFromApi<CodeContributorsResponse>(
      routes.api.hallOfFameCodeContributors,
    ),
  ]);

  // In production a failed refresh throws, so Next.js keeps serving the last good page.
  // `next build` and `next dev` (CI's E2E runs without the API) show the empty state instead.
  const canRenderWithoutApi =
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD;
  if (!stories && !canRenderWithoutApi) {
    throw new Error('Hall of Fame: Success Stories unavailable');
  }

  return {
    props: { ...preFetch.props, stories: stories ?? [], codeContributors },
    revalidate: HALL_OF_FAME_REVALIDATE_SECONDS,
  };
};

export default HallOfFamePage;
