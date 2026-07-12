import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const requiredTokens = [
  "#f5f4ef",
  "#fcfbf7",
  "#efeee8",
  "#181818",
  "#5f625f",
  "#d4d2ca",
  "#b8b6ae",
  "#d92d16",
  "#b82310",
  "#111214",
  "#18191c",
  "#1d1f22",
  "#f2f0ea",
  "#aaa8a1",
  "#303237",
  "#484b51",
  "#00e6b0",
  "#6dffd5",
  "1180px",
  "7px",
  "12px",
  "18px",
];

const root = process.cwd();
const [tokens, provenance] = await Promise.all([
  readFile(path.join(root, "src", "styles", "tokens.css"), "utf8"),
  readFile(path.join(root, "THEME-SOURCE.md"), "utf8"),
]);

const missing = requiredTokens.filter((token) => !tokens.toLowerCase().includes(token));
if (missing.length > 0) {
  console.error(`Token snapshot is missing required values: ${missing.join(", ")}`);
  process.exitCode = 1;
}

if (!/Synchronized from commit: `?[0-9a-f]{40}`?/i.test(provenance)) {
  console.error("THEME-SOURCE.md must record an exact 40-character source commit SHA");
  process.exitCode = 1;
}
if (!provenance.includes("docs/.vitepress/theme/styles/tokens.css")) {
  console.error("THEME-SOURCE.md does not name the main-site token source file");
  process.exitCode = 1;
}

if (process.exitCode !== 1) {
  console.log("Theme token snapshot and provenance are present");
}
