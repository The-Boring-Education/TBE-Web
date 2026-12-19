import type { Page } from "@playwright/test";
import type { SiteSearchResponse } from "@tbe/types";

import { expect, test } from "../fixtures/platform.fixture";

const SEARCH_RESULTS: Omit<SiteSearchResponse, "query"> = {
  total: 3,
  groups: [
    {
      kind: "course",
      label: "Courses",
      entries: [
        {
          id: "course:1",
          kind: "course",
          title: "JavaScript Basics",
          subtitle: "Start your programming journey",
          app: "platform",
          path: "/shiksha/javascript-basics",
          isPremium: false,
        },
        {
          id: "course:2",
          kind: "course",
          title: "JavaScript Masterclass",
          subtitle: "Go deep on the language",
          app: "platform",
          path: "/shiksha/javascript-masterclass",
          isPremium: true,
        },
      ],
    },
    {
      kind: "dsa-question",
      label: "DSA questions",
      entries: [
        {
          id: "dsa-question:1",
          kind: "dsa-question",
          title: "Two Sum in JavaScript",
          subtitle: "Arrays · Easy",
          app: "dsayatra",
          path: "/sheets?topic=arrays&question=two-sum",
          isPremium: false,
        },
      ],
    },
  ],
};

/** Search and Site Settings are fetched straight from the API (not the proxy), so match any API host. */
const mockSiteSearchApis = async (page: Page, siteSearch: boolean) => {
  await page.route(/\/api\/v1\/site-settings(\?.*)?$/, (route) =>
    route.fulfill({
      json: { status: true, data: { siteSearch, pricingSurface: true } },
    }),
  );
  await page.route(/\/api\/v1\/search\?/, (route) => {
    const query = new URL(route.request().url()).searchParams.get("q") ?? "";
    return route.fulfill({
      json: { status: true, data: { query, ...SEARCH_RESULTS } },
    });
  });
};

const courseProps = (slug: string, name: string) => ({
  slug: `/shiksha/${slug}`,
  meta: "",
  seoMeta: {
    title: `${name} | Shiksha | The Boring Education`,
    siteName: "Shiksha The Boring Education",
    description: `${name} on Shiksha`,
    url: `/shiksha/${slug}`,
    keywords: name,
    type: "website",
    robots: "follow, index",
    image: "/images/og.png",
    author: "The Boring Education Team",
    publisher: "The Boring Education",
  },
  course: {
    _id: `course-${slug}`,
    name,
    slug,
    access: {
      isEnrolled: false,
      isPaid: false,
      hasFullAccess: false,
      lockedStepIds: [`chapter-${slug}`],
    },
    isEnrolled: false,
    chapters: [
      {
        _id: `chapter-${slug}`,
        name: `${name}: first steps`,
        isCompleted: false,
      },
    ],
  },
});

const COURSE_PAGE_PROPS: Record<string, ReturnType<typeof courseProps>> = {
  "javascript-basics": courseProps("javascript-basics", "JavaScript Basics"),
  "javascript-masterclass": courseProps(
    "javascript-masterclass",
    "JavaScript Masterclass",
  ),
};

/**
 * Same-app results navigate client-side, so course pages load their props from
 * `/_next/data`; serving them here makes the destination independent of the API.
 */
const mockCoursePages = async (page: Page) => {
  await page.route(/\/_next\/data\/[^/]+\/shiksha\/([^/?]+)\.json/, (route) => {
    const slug = /\/shiksha\/([^/?]+)\.json/.exec(route.request().url())?.[1];
    const pageProps = slug ? COURSE_PAGE_PROPS[slug] : undefined;
    return pageProps
      ? route.fulfill({ json: { pageProps, __N_SSG: true } })
      : route.continue();
  });
};

const searchDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Search TBE" });

const courseHeading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });

test.describe("Site Search", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("finds content from the header and the keyboard and opens the chosen result", async ({
    platformPage: page,
  }) => {
    await mockSiteSearchApis(page, true);
    await mockCoursePages(page);
    await page.goto("/shiksha");

    await page.getByRole("button", { name: "Search TBE" }).click();
    await expect(searchDialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(searchDialog(page)).toBeHidden();

    await page.keyboard.press("ControlOrMeta+K");
    await expect(searchDialog(page)).toBeVisible();

    await page
      .getByPlaceholder("Search courses, chapters, DSA questions…")
      .fill("java");

    const firstResult = page.getByRole("option", { name: /JavaScript Basics/ });
    const premiumResult = page.getByRole("option", {
      name: /JavaScript Masterclass/,
    });
    const crossAppResult = page.getByRole("option", {
      name: /Two Sum in JavaScript/,
    });
    await expect(firstResult).toBeVisible();
    await expect(searchDialog(page).getByText("Courses")).toBeVisible();
    await expect(searchDialog(page).getByText("DSA questions")).toBeVisible();
    await expect(premiumResult).toContainText("Premium");
    await expect(crossAppResult).toContainText("DSA Yatra");

    await expect(firstResult).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(premiumResult).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await expect(firstResult).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/shiksha\/javascript-basics$/);
    await expect(searchDialog(page)).toBeHidden();
    await expect(courseHeading(page, "JavaScript Basics")).toBeVisible();

    // Another course reuses the same page component; it must show the new course, not the previous one.
    await page.keyboard.press("ControlOrMeta+K");
    await page
      .getByPlaceholder("Search courses, chapters, DSA questions…")
      .fill("java");
    await premiumResult.click();
    await expect(page).toHaveURL(/\/shiksha\/javascript-masterclass$/);
    await expect(courseHeading(page, "JavaScript Masterclass")).toBeVisible();
    await expect(courseHeading(page, "JavaScript Basics")).toHaveCount(0);
  });

  test("stays hidden when Site Search is switched off", async ({
    platformPage: page,
  }) => {
    await mockSiteSearchApis(page, false);
    const settingsLoaded = page.waitForResponse(/\/api\/v1\/site-settings/);
    await page.goto("/shiksha");
    await settingsLoaded;

    await expect(page.getByRole("button", { name: "Search TBE" })).toHaveCount(
      0,
    );
    await page.keyboard.press("ControlOrMeta+K");
    await expect(searchDialog(page)).toBeHidden();
  });
});
