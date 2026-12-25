import { LoadingSpinner } from '@tbe/components';
import type { ExtendedCourseChapterModel } from '@tbe/interface';
import { useState } from 'react';

export const MiniProjectForm = ({
  step,
  onSave,
}: {
  step: ExtendedCourseChapterModel;
  onSave: (repoUrl: string, liveUrl?: string) => Promise<void>;
}) => {
  const { submission, starterRepoUrl, solutionUrl } = step;
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <section className='space-y-4'>
      {(step.isOptional ?? true) && (
        <p>Optional: build it to show your skills</p>
      )}
      <fieldset className='space-y-2'>
        <legend className='font-semibold'>Requirements</legend>
        {step.requirements?.map((item, index) => (
          <label key={index} className='flex gap-2'>
            <input type='checkbox' />
            {item}
          </label>
        ))}
      </fieldset>
      {starterRepoUrl && (
        <a
          className='block underline'
          href={starterRepoUrl}
          target='_blank'
          rel='noopener noreferrer'
        >
          Use the starter repo
        </a>
      )}
      {submission && !editing ? (
        <div className='flex flex-wrap gap-4 items-center'>
          <strong className='text-green-700'>Done ✓</strong>
          <a className='underline' href={submission.repoUrl}>
            GitHub repo
          </a>
          {submission.liveUrl && (
            <a className='underline' href={submission.liveUrl}>
              Live demo
            </a>
          )}
          <button
            className='border rounded px-3 py-1'
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          {solutionUrl && (
            <a className='underline' href={solutionUrl}>
              See reference solution
            </a>
          )}
        </div>
      ) : (
        <form
          className='space-y-3'
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setPending(true);
            setFailed(false);
            try {
              await onSave(
                String(form.get('repoUrl')).trim(),
                String(form.get('liveUrl')).trim() || undefined,
              );
              setEditing(false);
            } catch {
              setFailed(true);
            } finally {
              setPending(false);
            }
          }}
        >
          <label className='block'>
            GitHub repo URL
            <input
              className='block w-full border rounded-lg p-2'
              name='repoUrl'
              type='url'
              required
              maxLength={300}
              placeholder='https://github.com/owner/repo'
              defaultValue={submission?.repoUrl}
            />
          </label>
          <label className='block'>
            Live URL (optional)
            <input
              className='block w-full border rounded-lg p-2'
              name='liveUrl'
              type='url'
              maxLength={300}
              placeholder='https://…'
              defaultValue={submission?.liveUrl}
            />
          </label>
          {failed && (
            <p role='alert'>
              Could not save. Check your GitHub repo and HTTPS links, then try
              again.
            </p>
          )}
          <button
            type='submit'
            className='bg-primary text-white px-4 py-2 rounded-lg'
            disabled={pending}
          >
            {pending ? (
              <LoadingSpinner />
            ) : submission ? (
              'Save changes'
            ) : (
              'Submit project'
            )}
          </button>
          {editing && (
            <button
              type='button'
              className='ml-3'
              disabled={pending}
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          )}
        </form>
      )}
    </section>
  );
};
