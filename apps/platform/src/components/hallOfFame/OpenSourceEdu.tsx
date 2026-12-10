import { CodeContributorsGrid } from '@tbe/components';
import {
  CODE_CONTRIBUTORS_PREVIEW_COUNT,
  CONTRIBUTOR_PROGRAM_URL,
  GITHUB_ORG_URL,
  routes,
} from '@tbe/constants';
import type { CodeContributorsResponse } from '@tbe/types';
import { ArrowUpRight, Code2, Github } from 'lucide-react';
import Link from 'next/link';

export interface OpenSourceEduProps {
  /** Null when the list couldn't be loaded. */
  codeContributors: CodeContributorsResponse | null;
}

/** Open Source Edu: every Code Contributor across TBE's public repositories, and how to join them. */
const OpenSourceEdu = ({ codeContributors }: OpenSourceEduProps) => {
  const contributors = codeContributors?.contributors ?? [];

  return (
    <section
      aria-labelledby='open-source-edu-heading'
      className='scroll-mt-[80px] border-t border-zinc-200 bg-white'
      id='open-source-edu'
    >
      <div className='mx-auto max-w-[1120px] px-[20px] py-[56px]'>
        <span className='inline-flex items-center gap-[6px] text-[13px] font-bold uppercase tracking-wide text-[#E04848]'>
          <Code2 aria-hidden className='h-[16px] w-[16px]' />
          Open Source Edu
        </span>
        <h2
          className='mt-[8px] text-[28px] font-extrabold tracking-tight text-zinc-900 sm:text-[32px]'
          id='open-source-edu-heading'
        >
          The people building TBE
        </h2>
        <p className='mt-[10px] max-w-[680px] text-[15px] leading-relaxed text-zinc-600'>
          TBE is built in the open. Everyone whose work was merged into one of
          our public repositories is a Code Contributor, ranked here by their
          contributions.
        </p>

        {contributors.length > 0 && codeContributors ? (
          <>
            <p className='mt-[16px] text-[14px] font-semibold text-zinc-700'>
              {contributors.length} Code Contributors across{' '}
              {codeContributors.repositoryCount} public repositories
            </p>
            <div className='mt-[24px]'>
              <CodeContributorsGrid
                contributors={contributors}
                previewCount={CODE_CONTRIBUTORS_PREVIEW_COUNT}
              />
            </div>
          </>
        ) : (
          <div className='mt-[24px] rounded-[16px] border border-dashed border-zinc-300 px-[20px] py-[28px] text-center'>
            <p className='text-[15px] text-zinc-700'>
              We couldn&apos;t load contributors right now.
            </p>
            <a
              className='mt-[8px] inline-flex items-center gap-[6px] text-[14px] font-semibold text-[#E04848] hover:underline'
              href={GITHUB_ORG_URL}
              rel='noopener noreferrer'
              target='_blank'
            >
              <Github aria-hidden className='h-[16px] w-[16px]' />
              See TBE on GitHub
            </a>
          </div>
        )}

        <div className='mt-[40px] flex flex-col gap-[16px] rounded-[20px] bg-zinc-900 px-[24px] py-[28px] text-white sm:flex-row sm:items-center sm:justify-between sm:px-[32px]'>
          <div>
            <h3 className='text-[20px] font-extrabold'>Build TBE with us</h3>
            <p className='mt-[6px] max-w-[520px] text-[14px] leading-relaxed text-zinc-300'>
              Pick a good first issue, ship a fix, and see your name here. Want
              more? Grow with the community in the Contributor Program.
            </p>
          </div>
          <div className='flex flex-col gap-[10px] sm:flex-row sm:items-center'>
            <Link
              className='rounded-[12px] bg-[#FF5757] px-[18px] py-[11px] text-center text-[14px] font-bold text-white transition-colors hover:bg-[#E04848]'
              href={routes.contribute}
            >
              Start contributing
            </Link>
            <a
              className='inline-flex items-center justify-center gap-[6px] rounded-[12px] border border-white/30 px-[18px] py-[11px] text-[14px] font-semibold text-white transition-colors hover:bg-white/10'
              href={CONTRIBUTOR_PROGRAM_URL}
              rel='noopener noreferrer'
              target='_blank'
            >
              Contributor Program
              <ArrowUpRight aria-hidden className='h-[16px] w-[16px]' />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default OpenSourceEdu;
