import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (value: string) => {
          (window as typeof window & { __copiedPassword?: string }).__copiedPassword = value;
          return Promise.resolve();
        },
      },
    });
  });
  await page.goto("./");
});

test("loads from the project path and immediately generates a valid default", async ({ page }) => {
  await expect(page).toHaveTitle("密码规则生成器 · Qrzzzz");
  await expect(page.getByRole("heading", { name: "密码生成器" })).toBeVisible();
  await expect(page.getByRole("button", { name: "更多规则" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );

  const output = page.locator("output");
  await expect(output).toHaveAttribute("aria-label", "当前生成的密码");
  await expect(output).toHaveText(/^.{18}$/);
  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  await expect(page.getByText("系统级加密安全随机")).toBeHidden();
});

test("switches quick presets and regenerates without persisting the result", async ({ page }) => {
  const output = page.locator("output");
  const initial = await output.textContent();

  await page.getByRole("combobox", { name: "方案" }).selectOption("alphanumeric");
  await expect(output).toHaveAttribute("aria-label", "当前生成的密码");
  await expect(output).toHaveText(/^[A-Za-z0-9]{18}$/);

  await page.getByRole("combobox", { name: "方案" }).selectOption("strong");
  await expect(output).toHaveText(/^.{24}$/);
  expect(await output.textContent()).not.toBe(initial);
});

test("copies only after a user action and reports success without reading the password aloud", async ({
  page,
}) => {
  const output = page.locator("output");
  await expect(output).toHaveAttribute("aria-label", "当前生成的密码");
  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  const password = await output.textContent();

  await page.getByRole("button", { name: "复制密码" }).click();
  await expect(page.getByText("已复制到剪贴板。")).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as typeof window & { __copiedPassword?: string }).__copiedPassword,
    ),
  ).toBe(password);
  await expect(page.getByText(`已复制到剪贴板。${password ?? ""}`)).toHaveCount(0);
});

test("regenerates and can hide or clear the in-memory result", async ({ page }) => {
  const output = page.locator("output");
  const initial = await output.textContent();

  await page.getByRole("button", { name: "重新生成" }).click();
  await expect.poll(() => output.textContent()).not.toBe(initial);

  await page.getByRole("button", { name: "隐藏" }).click();
  await expect(output).toHaveAttribute("aria-label", "密码已遮挡");
  await expect(output).toHaveText(/^•{18}$/);

  await page.getByLabel("更多结果操作").click();
  await page.getByRole("button", { name: "清除结果" }).click();
  await expect(output).toHaveText("尚无结果");
  await expect(page.getByRole("button", { name: "复制密码" })).toBeDisabled();
});

test("stops without a weak fallback when Web Crypto is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.crypto, "getRandomValues", {
      configurable: true,
      value: undefined,
    });
  });
  await page.goto("./");

  await expect(
    page.getByText("当前浏览器不支持所需的安全随机源，因此无法生成密码。"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "复制密码" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "重新生成" })).toBeDisabled();
});
