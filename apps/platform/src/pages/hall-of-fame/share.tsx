import { LoadingSpinner, SEO } from '@tbe/components';
import { routes, SUCCESS_STORY_LIMITS } from '@tbe/constants';
import { useUser } from '@tbe/hooks';
import type { PageProps } from '@tbe/interface';
import { useMutation } from '@tbe/query';
import type { SubmitSuccessStoryRequest } from '@tbe/types';
import { getPreFetchProps, sendRequest } from '@tbe/utils';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import type { GetStaticProps } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { type FormEvent, Fragment, useEffect, useState } from 'react';

type FieldErrors = Partial<Record<keyof SubmitSuccessStoryRequest, string>>;

const { title: TITLE, story: STORY, link: LINK } = SUCCESS_STORY_LIMITS;

const LABEL_CLASS = 'block text-[14px] font-semibold text-zinc-800';
const INPUT_CLASS =
  'mt-[6px] w-full rounded-[12px] border border-zinc-300 bg-white px-[14px] py-[10px] text-[15px] text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-[#FF5757] focus:ring-2 focus:ring-[#FF5757]/20';

const FieldError = ({ id, message }: { id: string; message?: string }) =>
  message ? (
    <p className='mt-[6px] text-[13px] font-medium text-red-600' id={id}>
      {message}
    </p>
  ) : null;

const ShareSuccessStoryPage = ({ seoMeta }: PageProps) => {
  const router = useRouter();
  const { isAuth, loading } = useUser();
  const [values, setValues] = useState({ title: '', story: '', link: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!loading && !isAuth) {
      void router.replace(
        `${routes.login}?redirect=${encodeURIComponent(routes.hallOfFameShare)}`,
      );
    }
  }, [loading, isAuth, router]);

  const submitStory = useMutation({
    mutationFn: (payload: SubmitSuccessStoryRequest) =>
      sendRequest({
        url: routes.api.hallOfFameStories,
        method: 'POST',
        body: payload,
      }),
  });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});
    setFormError(null);
    const response = await submitStory.mutateAsync(values);
    if (response.status === true) {
      setSubmitted(true);
      return;
    }
    if (response.error && typeof response.error === 'object') {
      setErrors(response.error as FieldErrors);
    }
    setFormError(response.message ?? 'Something went wrong. Please try again.');
  };

  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `story-${name}-error` : undefined,
  });

  return (
    <Fragment>
      <SEO seoMeta={seoMeta} />
      <main className='min-h-screen w-full bg-[#FAFAFC]'>
        <div className='mx-auto max-w-[720px] px-[20px] pb-[64px] pt-[32px]'>
          <Link
            className='inline-flex items-center gap-[6px] text-[14px] font-semibold text-zinc-500 transition-colors hover:text-[#FF5757]'
            href={routes.hallOfFame}
          >
            <ArrowLeft aria-hidden className='h-[16px] w-[16px]' />
            Hall of Fame
          </Link>
          <h1 className='mt-[20px] text-[30px] font-extrabold tracking-tight text-zinc-900 sm:text-[36px]'>
            Share your Success Story
          </h1>
          <p className='mt-[8px] text-[15px] leading-relaxed text-zinc-600'>
            Landed a job, an internship or a hackathon win? Tell other learners
            how you got there. We review every story before it goes on the Hall
            of Fame, with the name and photo from your TBE account.
          </p>

          <div className='mt-[24px] rounded-[20px] border border-zinc-200/80 bg-white p-[20px] shadow-sm sm:p-[28px]'>
            {loading || !isAuth ? (
              <div className='flex justify-center py-[48px]'>
                <LoadingSpinner />
              </div>
            ) : submitted ? (
              <div className='py-[24px] text-center' role='status'>
                <CheckCircle2
                  aria-hidden
                  className='mx-auto h-[40px] w-[40px] text-emerald-500'
                />
                <h2 className='mt-[12px] text-[20px] font-extrabold text-zinc-900'>
                  Thanks for sharing!
                </h2>
                <p className='mt-[6px] text-[15px] text-zinc-600'>
                  Your story is waiting for review. Once it&apos;s approved,
                  it&apos;ll appear on the Hall of Fame.
                </p>
                <Link
                  className='mt-[20px] inline-block text-[15px] font-semibold text-[#E04848] hover:underline'
                  href={routes.hallOfFame}
                >
                  Back to the Hall of Fame
                </Link>
              </div>
            ) : (
              <form noValidate onSubmit={handleSubmit}>
                {formError && (
                  <div
                    className='mb-[20px] rounded-[12px] border border-red-200 bg-red-50 px-[16px] py-[12px] text-[14px] font-medium text-red-700'
                    role='alert'
                  >
                    {formError}
                  </div>
                )}

                <label className={LABEL_CLASS} htmlFor='story-title'>
                  Title
                </label>
                <input
                  className={INPUT_CLASS}
                  id='story-title'
                  maxLength={TITLE.max}
                  placeholder='Landed my first SDE role at Swiggy'
                  {...field('title')}
                />
                <FieldError id='story-title-error' message={errors.title} />

                <label
                  className={`${LABEL_CLASS} mt-[20px]`}
                  htmlFor='story-story'
                >
                  Your story
                </label>
                <textarea
                  className={`${INPUT_CLASS} min-h-[180px] resize-y`}
                  id='story-story'
                  maxLength={STORY.max}
                  placeholder='What did you achieve, and how did TBE help you get there?'
                  {...field('story')}
                />
                <p className='mt-[4px] text-right text-[12px] text-zinc-400'>
                  {values.story.length}/{STORY.max}
                </p>
                <FieldError id='story-story-error' message={errors.story} />

                <label
                  className={`${LABEL_CLASS} mt-[16px]`}
                  htmlFor='story-link'
                >
                  Link{' '}
                  <span className='font-normal text-zinc-400'>(optional)</span>
                </label>
                <input
                  className={INPUT_CLASS}
                  id='story-link'
                  inputMode='url'
                  maxLength={LINK.max}
                  placeholder='https://www.linkedin.com/posts/…'
                  type='url'
                  {...field('link')}
                />
                <FieldError id='story-link-error' message={errors.link} />

                <button
                  className='mt-[24px] w-full rounded-[12px] bg-[#FF5757] px-[20px] py-[12px] text-[15px] font-bold text-white transition-colors hover:bg-[#E04848] disabled:opacity-60'
                  disabled={submitStory.isPending}
                  type='submit'
                >
                  {submitStory.isPending ? 'Sending…' : 'Submit for review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </Fragment>
  );
};

export const getStaticProps: GetStaticProps = async () =>
  getPreFetchProps({ slug: routes.hallOfFameShare });

export default ShareSuccessStoryPage;
