import {
  admin,
  api,
  apiBase,
  asAdmin,
  asLearner,
  expect,
  payOnFakeGateway,
  test,
} from "./fixtures";

test("publish a free course, enroll and complete its chapter", async ({
  page,
}) => {
  const course = await api.seedCourse();
  await asAdmin(page);
  await page.goto(`${admin}/courses`);
  await expect(page.getByText(course.name, { exact: true })).toBeVisible();

  await asLearner(page);
  await page.goto(`/shiksha/${course.slug}`);
  await page
    .getByRole("button", { name: /enroll free/i })
    .first()
    .click();
  await page
    .getByRole("link", { name: /continue learning/i })
    .first()
    .click();
  await expect(page.getByText(course.content)).toBeVisible();
  const completed = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      new URL(response.url()).pathname.endsWith("/user/shiksha/course"),
  );
  await page.getByRole("button", { name: /mark as completed/i }).click();
  expect(await (await completed).json()).toMatchObject({ status: true });
  await expect(
    page.getByRole("heading", { name: `You completed ${course.name}!` }),
  ).toBeVisible();
});

test("buy a paid course through hosted checkout and return to success", async ({
  page,
}) => {
  const course = await api.seedCourse({ price: 499 });
  await asLearner(page);
  await page.goto(`/checkout?productType=SHIKSHA&productId=${course.id}`);
  await page.getByRole("button", { name: /^pay .*499/i }).click();
  await payOnFakeGateway(page, "PAY");
  await expect(
    page.getByRole("heading", { name: "Payment confirmed" }),
  ).toBeVisible();
  const result = await page.request.get(`${apiBase}/shiksha/${course.id}`);
  expect(await result.json()).toMatchObject({
    data: { access: { hasFullAccess: true, fullAccessReason: "PURCHASE" } },
  });
});
