import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "更多规则" }).click();
});

test("exposes grouped advanced rules and updates the generated length", async ({ page }) => {
  await page.getByRole("button", { name: "长度、字符数量与允许符号" }).click();
  await expect(page.getByRole("group", { name: "长度" })).toBeVisible();
  await expect(page.getByRole("group", { name: /字符类别与组合/ })).toBeVisible();

  await page.getByLabel("固定为").fill("12");
  await expect(page.locator("output")).toHaveText(/^.{12}$/);

  await page.getByLabel("至少使用的类别数").selectOption("3");
  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  await expect(page.getByText(/12 位.*已通过检查/)).toBeVisible();
});

test("invalidates the old result immediately and explains an impossible length range", async ({
  page,
}) => {
  await page.getByRole("button", { name: "长度、字符数量与允许符号" }).click();
  await page.getByLabel("长度范围").check();
  await page.getByRole("spinbutton", { name: "最短长度", exact: true }).fill("20");
  await page.getByRole("spinbutton", { name: "最长长度", exact: true }).fill("8");

  await expect(page.getByRole("button", { name: "复制密码" })).toBeDisabled();
  await expect(page.locator("output")).toHaveAttribute("aria-label", "密码已遮挡");
  await expect(page.getByText(/最短长度不能大于最长长度/).first()).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("当前规则互相冲突");
});

test("supports exact class counts and reports the compact validation state", async ({ page }) => {
  await page.getByRole("button", { name: "长度、字符数量与允许符号" }).click();
  const digitMinimum = page.getByLabel("数字最少数量");
  const digitMaximum = page.getByLabel("数字最多数量，留空表示不限");
  await digitMinimum.fill("4");
  await digitMaximum.fill("4");

  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  await expect(page.getByText(/已通过检查/)).toBeVisible();
});
