import { timingSafeEqual } from 'node:crypto';

import { captureException } from '@sentry/nextjs';
import { apiStatusCodes, routes } from '@tbe/constants';
import { sendAPIResponse } from '@tbe/utils';
import type { NextApiRequest, NextApiResponse } from 'next';

function failure(res: NextApiResponse, code: number, message: string) {
  captureException(new Error(message), {
    tags: { flow: 'course_revalidation' },
  });
  return res.status(code).json(sendAPIResponse({ status: false, message }));
}

async function handlePostRevalidate(req: NextApiRequest, res: NextApiResponse) {
  const secret = process.env.COURSE_REVALIDATE_SECRET;
  const header = req.headers['x-revalidate-secret'];
  if (
    !secret ||
    typeof header !== 'string' ||
    Buffer.byteLength(header) !== Buffer.byteLength(secret) ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(header))
  ) {
    return failure(res, apiStatusCodes.UNAUTHORIZED, 'Unauthorized');
  }
  const slug = req.body?.slug;
  if (typeof slug !== 'string' || !/^[a-z0-9_-]+$/i.test(slug)) {
    return failure(res, apiStatusCodes.BAD_REQUEST, 'Invalid course slug');
  }
  try {
    await res.revalidate(routes.courseLanding(slug));
    return res
      .status(apiStatusCodes.OKAY)
      .json(sendAPIResponse({ status: true }));
  } catch {
    return failure(
      res,
      apiStatusCodes.INTERNAL_SERVER_ERROR,
      'Could not refresh course',
    );
  }
}

function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'POST':
      return handlePostRevalidate(req, res);
    default:
      return failure(
        res,
        apiStatusCodes.METHOD_NOT_ALLOWED,
        'Method not allowed',
      );
  }
}

export default handler;
