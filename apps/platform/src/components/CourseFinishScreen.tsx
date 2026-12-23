import { CertificateContent, LoadingSpinner } from '@tbe/components';
import { routes } from '@tbe/constants';
import { useGamifiedAction } from '@tbe/gamification';
import { useCertificate } from '@tbe/hooks';
import type { CertificateModel } from '@tbe/interface';
import { useQuery } from '@tbe/query';
import { sendRequest } from '@tbe/utils';
import { motion, useReducedMotion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { useState } from 'react';

import type { learningPath } from '../lib/shiksha/learningPath';

const CertificatePanel = ({ id }: { id: string }) => {
  const { certificateRef, handleDownload } = useCertificate();
  const { triggerGamifiedAction } = useGamifiedAction();
  const [downloadFailed, setDownloadFailed] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery<CertificateModel>({
    queryKey: ['certificate', id],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const result = await sendRequest({ url: routes.api.certificateById(id) });
      if (!result?.status || !result.data)
        throw new Error('Certificate unavailable');
      return result.data;
    },
  });
  const href = `${routes.certificate}/${encodeURIComponent(id)}`;
  const share = () => {
    const text = `I completed ${data?.programName} with The Boring Education! Here's my certificate: ${window.location.origin}${href}`;
    window.open(
      `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer',
    );
    void triggerGamifiedAction({
      gamificationAction: 'SOCIAL_SHARE',
      customMessage: 'Thanks for sharing your achievement!',
    });
  };
  return (
    <section className='space-y-4' aria-label='Your certificate'>
      {isLoading ? (
        <LoadingSpinner />
      ) : isError || !data ? (
        <p role='alert'>
          Could not load the preview.{' '}
          <button className='underline' onClick={() => void refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className='max-w-md mx-auto certificate-preview'>
          <CertificateContent
            certificateRef={certificateRef}
            courseName={data.programName}
            userName={data.userName}
            date={data.date}
            type={data.type}
          />
        </div>
      )}
      <div className='flex flex-wrap justify-center items-center gap-4'>
        <a className='underline' href={href}>
          View certificate
        </a>
        {data && (
          <>
            <button
              className='border rounded-lg py-2 px-4'
              onClick={() => {
                setDownloadFailed(false);
                void handleDownload(data.programName).catch(() =>
                  setDownloadFailed(true),
                );
              }}
            >
              Download
            </button>
            <button
              className='rounded-lg bg-blue-700 text-white py-2 px-4'
              onClick={share}
            >
              Share on LinkedIn
            </button>
          </>
        )}
      </div>
      {downloadFailed && <p role='alert'>Download failed. Please try again.</p>}
    </section>
  );
};

export const CourseFinishScreen = ({
  name,
  path,
  certificateId,
  generating,
  retry,
}: {
  name: string;
  path: ReturnType<typeof learningPath>;
  certificateId?: string;
  generating: boolean;
  retry: () => void;
}) => {
  const reducedMotion = useReducedMotion();
  const trophy = (
    <Trophy aria-hidden='true' className='mx-auto h-12 w-12 text-amber-500' />
  );
  return (
    <div className='space-y-7'>
      <header className='text-center space-y-3'>
        {reducedMotion ? (
          trophy
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', bounce: 0.45 }}
          >
            {trophy}
          </motion.div>
        )}
        <h1 className='text-2xl font-bold'>You completed {name}!</h1>
      </header>
      {certificateId ? (
        <CertificatePanel id={certificateId} />
      ) : generating ? (
        <div role='status'>
          <LoadingSpinner /> Preparing your certificate…
        </div>
      ) : (
        <p role='alert'>
          Certificate unavailable.{' '}
          <button className='underline' onClick={retry}>
            Try again
          </button>
        </p>
      )}
      <section className='border-t pt-5'>
        <h2 className='font-semibold text-lg'>
          Projects built: {path.projectsBuilt} of {path.projects.length}
        </h2>
        <ul>
          {path.projects.map(({ _id, name: title, submission }) => (
            <li
              key={String(_id)}
              className='flex gap-4 flex-wrap items-center py-3 border-b'
            >
              <a
                className='mr-auto hover:underline'
                href={path.stepHref(String(_id))}
              >
                {title}
              </a>
              {submission ? (
                <>
                  <a className='underline' href={submission.repoUrl}>
                    GitHub repo
                  </a>
                  {submission.liveUrl && (
                    <a className='underline' href={submission.liveUrl}>
                      Live demo
                    </a>
                  )}
                </>
              ) : (
                <a
                  className='font-semibold text-primary'
                  href={path.stepHref(String(_id))}
                >
                  Build it now
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <a
        className='inline-block font-semibold underline'
        href={routes.shikshaExplore}
      >
        What next? Explore other courses
      </a>
    </div>
  );
};
