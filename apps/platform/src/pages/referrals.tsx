import { getAccessToken } from '@tbe/auth';
import { LoadingSpinner, ReferralsHub, SEO } from '@tbe/components';
import { routes } from '@tbe/constants';
import { useUser } from '@tbe/hooks';
import type { PageProps } from '@tbe/interface';
import type { MyReferralsResponse } from '@tbe/types';
import { getPreFetchProps, sendRequest } from '@tbe/utils';
import { useRouter } from 'next/router';
import { Fragment, useCallback, useEffect, useState } from 'react';

const ReferralsPage = ({ seoMeta }: PageProps) => {
  const router = useRouter();
  const { isAuth, loading: loadingUser } = useUser();

  const [referralsData, setReferralsData] =
    useState<MyReferralsResponse | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    if (!loadingUser && !isAuth) {
      void router.push(
        `/login?returnTo=${encodeURIComponent(router.asPath || routes.referrals)}`,
      );
    }
  }, [isAuth, loadingUser, router]);

  const loadReferrals = useCallback(async () => {
    if (!isAuth) return;
    setIsLoadingData(true);
    setFetchError(null);
    try {
      const token = getAccessToken();
      const response = await sendRequest({
        url: routes.api.referralsMe,
        method: 'GET',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.status || !response.data) {
        setFetchError(
          typeof response.message === 'string'
            ? response.message
            : 'Please try again in a moment.',
        );
        return;
      }
      setReferralsData(response.data as MyReferralsResponse);
    } catch {
      setFetchError('Unable to reach the server. Please try again.');
    } finally {
      setIsLoadingData(false);
    }
  }, [isAuth]);

  useEffect(() => {
    if (isAuth) {
      void loadReferrals();
    }
  }, [isAuth, loadReferrals]);

  if (loadingUser) {
    return (
      <div className='min-h-screen flex items-center justify-center bg-[#FAFAFC]'>
        <LoadingSpinner />
      </div>
    );
  }

  if (!isAuth) {
    return null;
  }

  return (
    <Fragment>
      <SEO
        seoMeta={
          seoMeta || {
            title: 'Refer & Earn | The Boring Education',
            description:
              'Invite friends to The Boring Education and earn Lifetime Points when they start learning.',
          }
        }
      />
      <ReferralsHub
        data={referralsData}
        isLoading={isLoadingData}
        error={fetchError}
        onRetry={() => void loadReferrals()}
      />
    </Fragment>
  );
};

export const getServerSideProps = async () => ({
  ...(await getPreFetchProps({ slug: routes.referrals })),
});

export default ReferralsPage;
