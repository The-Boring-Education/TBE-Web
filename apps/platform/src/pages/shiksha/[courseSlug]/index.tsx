import type { GetStaticPropsContext } from 'next';

import { staticLandingProps } from '../../../lib/courseLanding';

export { default } from '../../../components/CourseLandingPage';

export const getStaticPaths = async () => ({
  paths: [],
  fallback: 'blocking' as const,
});
export const getStaticProps = (context: GetStaticPropsContext) =>
  staticLandingProps(context);
