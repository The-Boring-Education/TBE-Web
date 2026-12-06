import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/platform.fixture";

/**
 * Hall of Fame smoke. CI runs Platform without the API, so the populated page is reached by
 * client-side navigation with its `/_next/data` props stubbed.
 */

const STORY = {
  id: "6b14f78215a5632d818b93ed",
  name: "Asha Verma",
  photoUrl: null,
  title: "From a tier-3 college to SDE-1 at Zomato",
  story: `I started with zero DSA. ${"TBE's interview sheets gave me a plan, and projects gave me something to talk about. ".repeat(4)}`,
  link: "https://www.linkedin.com/posts/asha-verma_zomato",
  approvedAt: "2026-12-01T00:00:00.000Z",
};

const hallOfFameProps = {
  pageProps: {
    slug: "/hall-of-fame",
    seoMeta: {
      title: "Hall of Fame | The Boring Education",
      description: "Success Stories from TBE learners.",
      url: "/hall-of-fame",
    },
    stories: [STORY],
    codeContributors: {
      contributors: [
        {
          login: "imsks",
          avatarUrl: "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
          profileUrl: "https://github.com/imsks",
          contributions: 1440,
        },
      ],
      repositoryCount: 13,
      refreshedAt: "2026-12-06T00:00:00.000Z",
    },
  },
  __N_SSG: true,
};

/** Navigate the way a link does, through the Next.js router. */
const visit = (page: Page, url: string) =>
  page.evaluate(
    (target) =>
      (
        window as unknown as { next: { router: { push: (u: string) => void } } }
      ).next.router.push(target),
    url,
  );

test.describe("Hall of Fame", () => {
  test("shows approved stories and Open Source Edu", async ({
    platformPage: page,
  }) => {
    await page.route(
      (url) =>
        url.pathname.includes("/_next/data/") &&
        url.pathname.endsWith("/hall-of-fame.json"),
      (route) => route.fulfill({ json: hallOfFameProps }),
    );
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await Promise.all([
      page.waitForURL("**/hall-of-fame"),
      visit(page, "/hall-of-fame"),
    ]);

    await expect(
      page.getByRole("heading", { level: 1, name: /Real wins by/ }),
    ).toBeVisible();
    const story = page.getByRole("article").filter({ hasText: STORY.title });
    await expect(story).toContainText(STORY.name);
    const readMore = story.getByRole("button", { name: "Read more" });
    await readMore.click();
    await expect(
      story.getByRole("button", { name: "Show less" }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      story.getByRole("link", { name: /See it on linkedin\.com/ }),
    ).toHaveAttribute("href", STORY.link);

    const openSourceEdu = page.locator("#open-source-edu");
    await expect(openSourceEdu).toContainText("@imsks");
    await expect(
      openSourceEdu.getByRole("link", { name: "Start contributing" }),
    ).toHaveAttribute("href", "/contribute");
  });

  test("asks a logged-out visitor to log in before sharing, then brings them back", async ({
    platformPage: page,
  }) => {
    await page.goto("/hall-of-fame", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByText("No stories yet. Be the first to share yours."),
    ).toBeVisible();

    await Promise.all([
      page.waitForURL(
        `**/login?redirect=${encodeURIComponent("/hall-of-fame/share")}`,
      ),
      page.getByRole("link", { name: "Share your story" }).click(),
    ]);
  });
});
