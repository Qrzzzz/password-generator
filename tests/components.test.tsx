import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../src/App";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("password generator components", () => {
  it("generates a simple-mode result immediately and supports quick presets", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const output = container.querySelector("output");
    if (!output) throw new Error("Password output was not rendered");
    await waitFor(() => expect(output).toHaveAttribute("aria-label", "当前生成的密码"));
    expect(output?.textContent).toHaveLength(16);
    expect(screen.getByRole("button", { name: "复制密码" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: /更长密码/ }));
    await waitFor(() => expect(output.textContent).toHaveLength(24));
  });

  it("invalidates copying and exposes an actionable length diagnostic", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("tab", { name: "高级模式" }));
    const fixedLength = await screen.findByLabelText(/固定为/);
    await user.clear(fixedLength);
    await user.type(fixedLength, "2");

    await waitFor(() => expect(screen.getByRole("button", { name: "复制密码" })).toBeDisabled());
    const diagnostic = await screen.findByRole("button", {
      name: /各字符类别最低数量总和/,
    });
    expect(diagnostic).toHaveTextContent("建议：");
  });
});
