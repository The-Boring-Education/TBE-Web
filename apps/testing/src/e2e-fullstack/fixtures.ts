import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, type Page, request, test as base } from "@playwright/test";

import { admin, apiBase, platform, type Role, statePath } from "./environment";

export { admin, apiBase, expect, platform };

export const test = base.extend({
  context: async ({ context }, runTest) => {
    const origins = [admin, platform, new URL(apiBase).origin];
    await context.route("**/*", (route) =>
      origins.includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort("blockedbyclient"),
    );
    await runTest(context);
  },
});

const signIn = async (page: Page, role: Role) => {
  const state = JSON.parse(await readFile(statePath(role), "utf8"));
  await page.context().clearCookies();
  await page.context().addCookies(state.cookies);
};

export const asAdmin = (page: Page) => signIn(page, "admin");
export const asLearner = (page: Page) => signIn(page, "learner");

export const api = {
  async seedCourse({ price = 0 } = {}) {
    const client = await request.newContext({
      storageState: statePath("admin"),
      baseURL: `${apiBase}/`,
      failOnStatusCode: true,
      maxRedirects: 0,
      timeout: 90_000,
    });
    const slug = `smoke-${randomUUID()}`;
    const name = `Shiksha ${slug}`;
    const content = `Chapter body for ${slug}`;
    try {
      const created = await client.post("shiksha", {
        data: {
          slug,
          name,
          title: name,
          price,
          status: "DRAFT",
          description: "Full-stack smoke course",
          meta: "A course for browser tests",
          liveOn: "2024-01-01T00:00:00Z",
          coverImageURL: "/favicon.ico",
          roadmap: "Frontend",
          difficultyLevel: "Beginner",
        },
      });
      const {
        data: { _id: id },
      } = await created.json();
      expect(id).toMatch(/^[a-f\d]{24}$/);
      await client.post(`shiksha/${id}/chapter`, {
        data: {
          key: "first-chapter",
          name: "First chapter",
          content,
          contentFormat: "MARKDOWN",
          isFreePreview: false,
        },
      });
      await client.patch(`shiksha/${id}/status`, {
        data: { status: "PUBLISHED" },
      });
      return { id: String(id), name, slug, content };
    } finally {
      await client.dispose();
    }
  },
};

export const payOnFakeGateway = async (page: Page, action: "PAY" | "FAIL") => {
  await page.waitForURL(`${apiBase}/payment/fake/checkout?*`);
  const order = new URL(page.url()).searchParams.get("order_id");
  expect(order).toBeTruthy();
  await page
    .getByRole("button", {
      name: action === "PAY" ? "Pay" : "Fail",
      exact: true,
    })
    .click();
  await page.waitForURL(
    (url) =>
      url.origin === platform &&
      url.pathname === "/payment/status" &&
      url.searchParams.get("order_id") === order,
  );
};
