import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import {
  admin as adminOrigin,
  api,
  asAdmin,
  asLearner,
  expect,
  payOnFakeGateway,
  test,
} from "./fixtures";

const preview = `<Video provider="youtube" id="dQw4w9WgXcQ" title="Git overview" />

<Callout type="TIP">Stage your files first.</Callout>

<Quiz>
  <Question text="Which command stages files?" answer="2">
    <Option>git log</Option>
    <Option>git add</Option>
  </Question>
</Quiz>`;
const playground =
  '<Playground template="react">\n\n```jsx file=/App.js active\nexport default () => <h1>Hello</h1>;\n```\n\n</Playground>';

const addStep = async (
  page: Page,
  title: string,
  key: string,
  content: string,
) => {
  await page.getByRole("button", { name: "Add step" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#chapterName").fill(title);
  await dialog.locator("#chapterKey").fill(key);
  if (key === "preview") await dialog.locator("#isFreePreview").click();
  if (key === "project") {
    await dialog.getByLabel("Step type").selectOption("MINI_PROJECT");
    await dialog.getByLabel(/requirements/i).fill("Include a README");
    await dialog.getByLabel("Required for certificate").click();
  }
  await dialog.locator("#step-content").fill(content);
  if (key === "invalid") {
    await expect(dialog.getByText(/Unknown component/).first()).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
  } else {
    await dialog.locator('button[type="submit"]').click();
    await expect(
      page.getByRole("button", { name: `Drag ${title} to reorder` }),
    ).toBeVisible();
  }
  await expect(dialog).toBeHidden();
};

const createDraft = async (admin: Page, slug: string) => {
  await asAdmin(admin);
  await admin.goto(`${adminOrigin}/courses`);
  await admin.getByRole("button", { name: "Create Course" }).first().click();
  await admin.locator("#name").fill("Build with Git");
  await admin.locator("#slug").fill(slug);
  await admin.locator("#description").fill("Ship a portfolio project.");
  await admin.locator("#coverImageURL").fill("https://example.org/git.png");
  await admin.locator("#price").fill("499");
  await admin.locator("#compareAtPrice").fill("999");
  await admin.getByRole("button", { name: "Create course" }).click();
  await expect(admin.getByRole("tab", { name: "Steps" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await addStep(admin, "First commit", "preview", preview);
  await addStep(
    admin,
    "My repository",
    "project",
    "Publish your first repository.",
  );
  await addStep(admin, "Live editor", "editor", playground);
  const project = admin.getByRole("button", {
    name: "Drag My repository to reorder",
  });
  const editor = admin.getByRole("button", {
    name: "Drag Live editor to reorder",
  });
  await Promise.all([
    admin.waitForResponse(
      (res) =>
        res.url().includes("/admin/content-order") &&
        res.request().method() === "PATCH" &&
        res.ok(),
    ),
    project.dragTo(editor),
  ]);
  await addStep(admin, "Invalid", "invalid", "<Quizz />");
};

const writeLanding = async (admin: Page) => {
  await admin.getByRole("tab", { name: "Landing Page" }).click();
  await admin.getByRole("radio", { name: "Sunset" }).check();
  await admin.getByLabel("Tagline").fill("Your first public portfolio");
  for (const [index, label] of ["Commits", "Repositories"].entries()) {
    await admin.getByRole("button", { name: "Add stat" }).click();
    await admin
      .getByLabel("Stat label", { exact: true })
      .nth(index)
      .fill(label);
    await admin
      .getByLabel("Stat value", { exact: true })
      .nth(index)
      .fill(String(index + 1));
    await admin
      .getByLabel("Source", { exact: true })
      .nth(index)
      .fill("Course exercises");
  }
  await admin.getByLabel("Chart").first().selectOption("BAR");
  for (const point of [1, 2]) {
    await admin.getByLabel(`Point ${point} label`).fill(`Day ${point}`);
    await admin.getByLabel(`Point ${point} value`).fill(String(point));
  }
  await admin.getByRole("button", { name: "Add persona" }).click();
  await admin.getByLabel("Persona title").fill("New programmers");
  await admin
    .getByLabel("Persona description")
    .fill("Start without Git experience.");
  await admin.getByRole("button", { name: "Add question" }).click();
  await admin
    .getByLabel("Question", { exact: true })
    .fill("What tools do I need?");
  await admin.getByLabel("Answer", { exact: true }).fill("A Git installation.");
  await admin.getByRole("button", { name: "Save landing page" }).click();
  await expect(admin.getByText("Landing page saved")).toBeVisible();
};

const featureCoupon = async (admin: Page, code: string) => {
  await admin.getByRole("tab", { name: "Coupons" }).click();
  await admin.getByRole("button", { name: "Create for this course" }).click();
  const dialog = admin.getByRole("dialog");
  await dialog.getByPlaceholder("FREEDOM20").fill(code);
  await dialog.getByRole("button", { name: /Flat/ }).click();
  await dialog.locator("#coupon-discount").fill("400");
  await dialog
    .getByPlaceholder("20% off for Independence Day")
    .fill("Launch offer");
  await dialog
    .locator('input[type="date"]')
    .fill(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  await dialog.getByRole("button", { name: "Create Coupon" }).click();
  await expect(dialog).toBeHidden();
  await admin.getByRole("button", { name: "Make featured" }).click();
  await expect(
    admin.getByRole("button", { name: "Remove featured" }),
  ).toBeVisible();
};

const publish = async (admin: Page) => {
  const popup = admin.waitForEvent("popup");
  await admin.getByRole("button", { name: /Preview as learner/i }).click();
  const draft = await popup;
  await expect(draft.getByText("Preview, not published")).toBeVisible();
  await draft.close();
  await admin.bringToFront();
  await admin.getByLabel("Course status").press("Enter");
  await admin.getByRole("option", { name: "Published" }).click();
  await expect(admin.getByLabel("Course status")).toHaveText("Published");
};

const completeChapter = async (page: Page) => {
  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/user/shiksha/course") &&
        res.request().method() === "PATCH" &&
        res.ok(),
    ),
    page.getByRole("button", { name: "Mark As Completed" }).first().click(),
  ]);
};

test("a failed payment can be retried and returns to the unlocked lesson", async ({
  page,
}) => {
  const course = await api.seedCourse({ price: 499 });
  const next = `/shiksha/${course.slug}/learn`;
  await asLearner(page);
  await page.goto(
    `/checkout?${new URLSearchParams({ productType: "SHIKSHA", productId: course.id, next })}`,
  );
  const pay = page.getByRole("button", { name: /^pay .*499/i });
  await pay.click();
  await payOnFakeGateway(page, "FAIL");
  await expect(page.getByText("Payment was not completed.")).toBeVisible();
  await page.getByRole("link", { name: "Retry" }).click();
  await pay.click();
  await payOnFakeGateway(page, "PAY");
  await expect(
    page.getByRole("heading", { name: "Payment confirmed" }),
  ).toBeVisible();
  await expect(page.getByText(course.content)).toBeVisible();
});

test("from a draft course to a paid learner's portfolio and certificate", async ({
  page,
}) => {
  const slug = `git-${randomUUID()}`;
  page.setDefaultTimeout(20_000);
  const admin = await page.context().newPage();
  admin.setDefaultTimeout(25_000);
  await createDraft(admin, slug);
  await writeLanding(admin);
  const code = `GIT${randomUUID().slice(0, 8).toUpperCase()}`;
  await featureCoupon(admin, code);
  await publish(admin);
  const editorUrl = admin.url();
  await admin.close();
  await asLearner(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/shiksha/${slug}`);
  await expect(page.locator('[data-course-theme="sunset"]')).toBeVisible();
  await expect(page.getByRole("figure", { name: /Commits/ })).toBeVisible();
  await expect(page.getByText("New programmers")).toBeVisible();
  await expect(page.getByText("What tools do I need?")).toBeVisible();
  await expect(
    page.getByText(`Launch offer: ₹99 with ${code}`).first(),
  ).toBeVisible();
  await expect(page.locator("s", { hasText: "₹499" }).first()).toBeVisible();
  await expect(page.getByText(/What you.ll build/i)).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Live editor/ }).getByLabel("Locked"),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 840 });
  await page
    .getByRole("button", { name: /Enroll free to preview/i })
    .first()
    .click();
  await expect(page.getByText(/Your progress:/)).toBeVisible();
  await page.getByRole("link", { name: /First commit.*Preview/ }).click();
  await expect(page.locator('iframe[title="Git overview"]')).toBeAttached();
  await expect(page.getByText("Stage your files first.")).toBeVisible();
  await page.getByRole("radio", { name: "git add" }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Correct!")).toBeVisible();
  const editor = page.getByRole("link", { name: /Live editor/ }).first();
  const href = await editor.getAttribute("href");
  if (!href) throw new Error("Missing editor step URL");
  const lockedUrl = new URL(href, page.url()).href;
  await editor.click();
  await expect(page).toHaveURL(lockedUrl);
  await expect(page.getByText(/Live editor is locked/)).toBeVisible();
  await page.getByRole("link", { name: /Buy now/ }).click();
  await expect(page).toHaveURL(new RegExp(`coupon=${code}`));
  await expect(page.getByRole("button", { name: /Pay ₹99/ })).toBeVisible();
  await page.getByRole("button", { name: /Pay ₹99/ }).click();
  await payOnFakeGateway(page, "PAY");
  await expect(page.getByText(/Your purchase is confirmed/)).toBeVisible();
  await expect(page).toHaveURL(lockedUrl);
  await expect(
    page
      .getByTestId("playground")
      .getByRole("button", { name: "Reset", exact: true }),
  ).toBeVisible();
  await completeChapter(page);
  await page
    .getByRole("link", { name: /First commit/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "First commit" }),
  ).toBeVisible();
  await completeChapter(page);
  await page
    .getByRole("link", { name: /My repository/ })
    .first()
    .click();
  const repoUrl = `https://github.com/learner/${slug}`;
  await page.getByLabel(/GitHub/i).fill(repoUrl);
  await page.getByRole("button", { name: /Submit project/i }).click();
  await expect(page.getByText(/30 points/i).first()).toBeVisible();
  await page.getByRole("button", { name: "✕" }).click();
  await expect(page.getByText(/Projects built.*1 of 1/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /certificate/i })).toBeVisible();
  await expect(page.locator(`a[href="${repoUrl}"]`).first()).toBeVisible();
  await asAdmin(page);
  await page.goto(editorUrl);
  await page.getByRole("tab", { name: "Learners & Submissions" }).click();
  await expect(page.getByText("Purchase", { exact: true })).toBeVisible();
  await expect(page.locator(`a[href="${repoUrl}"]`)).toBeVisible();
});
