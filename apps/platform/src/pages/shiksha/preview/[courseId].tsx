import type { GetServerSidePropsContext } from 'next';

import { previewProps } from '../../../lib/courseLanding';

export { default } from '../../../components/CourseLandingPage';

export const getServerSideProps = (context: GetServerSidePropsContext) =>
  previewProps(context, 'landing');
