import { logger } from "@/lib/utils/logger";

export async function revalidateCourse(slug: string): Promise<void> {
  const secret = process.env.COURSE_REVALIDATE_SECRET;
  const platform = process.env.NEXT_PUBLIC_PLATFORM_URL;
  if (!secret || !platform || !slug) {
    logger.warn("Skipping unconfigured course revalidation", { slug });
    return;
  }
  try {
    const response = await fetch(new URL("/api/revalidate-course", platform), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ slug }),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if (!response.ok)
      logger.warn("Course revalidation rejected", {
        slug,
        status: response.status,
      });
  } catch {
    logger.warn("Course revalidation failed", { slug });
  }
}
