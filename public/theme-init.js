(() => {
  "use strict";
  const key = "vitepress-theme-appearance";
  const root = document.documentElement;
  const media = matchMedia("(prefers-color-scheme: dark)");
  const read = () => {
    try {
      const value = localStorage.getItem(key);
      return value === "light" || value === "dark" || value === "auto" ? value : "auto";
    } catch {
      return "auto";
    }
  };
  const apply = () => {
    const preference = read();
    const theme = preference === "auto" ? (media.matches ? "dark" : "light") : preference;
    root.dataset.appearance = preference;
    root.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#111214" : "#f5f4ef");
  };
  apply();
  media.addEventListener("change", apply);
})();
