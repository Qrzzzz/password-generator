import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await page.getByRole("tab", { name: "高级模式" }).click();
});

test("exposes structured advanced rules and updates the generated length", async ({ page }) => {
  await expect(page.getByRole("tabpanel", { name: "高级模式" })).toBeVisible();
  await expect(page.getByRole("group", { name: "长度" })).toBeVisible();
  await expect(page.getByRole("group", { name: /字符类别与组合/ })).toBeVisible();

  await page.getByLabel("固定为").fill("12");
  await expect(page.locator("output")).toHaveText(/^.{12}$/);

  await page.getByLabel("至少使用的类别数").selectOption("3");
  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  const summary = page.getByRole("region", { name: "规则摘要" });
  await expect(summary.getByText("至少使用 4 类允许字符中的 3 类", { exact: true })).toBeVisible();
});

test("invalidates the old result immediately and explains an impossible length range", async ({
  page,
}) => {
  await page.getByLabel("长度范围").check();
  await page.getByRole("spinbutton", { name: "最短长度", exact: true }).fill("20");
  await page.getByRole("spinbutton", { name: "最长长度", exact: true }).fill("8");

  await expect(page.getByRole("button", { name: "复制密码" })).toBeDisabled();
  await expect(page.locator("output")).toHaveAttribute("aria-label", "密码已遮挡");
  await expect(page.getByText(/个错误/)).toBeVisible();

  const diagnostic = page.getByRole("button", { name: /最短长度不能大于最长长度/ });
  await expect(diagnostic).toContainText(/建议：/);
  await diagnostic.click();
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          ["minimum-length", "maximum-length"].includes(document.activeElement?.id ?? ""),
        ),
      { timeout: 5_000 },
    )
    .toBe(true);
});

test("supports exact class counts and reports independent compliance", async ({ page }) => {
  const digitMinimum = page.getByLabel("数字最少数量");
  const digitMaximum = page.getByLabel("数字最多数量，留空表示不限");
  await digitMinimum.fill("4");
  await digitMaximum.fill("4");

  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  await expect(page.getByText(/恰好.*4.*数字|数字.*恰好.*4/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "合规性报告" })).toBeVisible();
  await expect(page.getByText(/通过/).last()).toBeVisible();
});
