import { expect, test } from "@playwright/test";

test("keeps the generated password out of URLs and persistent browser storage", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (value: string) => {
          (window as typeof window & { __privacyTestPassword?: string }).__privacyTestPassword =
            value;
          return Promise.resolve();
        },
      },
    });
  });
  await page.goto("./");
  const copyButton = page.getByRole("button", { name: "复制密码" });
  await expect(copyButton).toBeEnabled();
  await copyButton.click();
  const password = await page.evaluate(
    () =>
      (window as typeof window & { __privacyTestPassword?: string }).__privacyTestPassword ?? "",
  );
  expect(password).toMatch(/^.{18}$/);

  const state = await page.evaluate(async (secret) => {
    const readValues = (storage: Storage) =>
      Array.from({ length: storage.length }, (_, index) => {
        const key = storage.key(index);
        return key === null ? null : storage.getItem(key);
      }).filter((value): value is string => value !== null);
    const localValues = readValues(window.localStorage);
    const sessionValues = readValues(window.sessionStorage);
    const databases = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [];
    const registrations =
      "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistrations() : [];

    return {
      urlContainsSecret: window.location.href.includes(secret ?? ""),
      titleContainsSecret: document.title.includes(secret ?? ""),
      localContainsSecret: localValues.some((value) => value.includes(secret ?? "")),
      sessionContainsSecret: sessionValues.some((value) => value.includes(secret ?? "")),
      cookieContainsSecret: document.cookie.includes(secret ?? ""),
      databaseCount: databases.length,
      serviceWorkerCount: registrations.length,
    };
  }, password);

  expect(state).toEqual({
    urlContainsSecret: false,
    titleContainsSecret: false,
    localContainsSecret: false,
    sessionContainsSecret: false,
    cookieContainsSecret: false,
    databaseCount: 0,
    serviceWorkerCount: 0,
  });
});

test("does not issue requests after initial resources have loaded", async ({ page }) => {
  await page.goto("./");
  await page.waitForLoadState("networkidle");

  const laterRequests: string[] = [];
  page.on("request", (request) => laterRequests.push(request.url()));

  await page.getByRole("button", { name: "重新生成" }).click();
  await expect(page.getByRole("button", { name: "复制密码" })).toBeEnabled();
  await page.getByRole("button", { name: "更多规则" }).click();
  await expect(page.getByText("更多规则", { exact: true }).last()).toBeVisible();

  expect(laterRequests).toEqual([]);
});

test("automatically masks the result after the page becomes hidden", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator("output")).toHaveAttribute("aria-label", "当前生成的密码");

  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });

  await expect(page.locator("output")).toHaveAttribute("aria-label", "密码已遮挡");
  await expect(page.getByRole("button", { name: "显示" })).toBeVisible();
});

test("runs without CSP violations", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/content security policy|refused to/i.test(message.text())) {
      violations.push(message.text());
    }
  });

  await page.goto("./");
  await page.waitForLoadState("networkidle");
  expect(violations).toEqual([]);
});
