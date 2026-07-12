import { gzipSync } from "node:zlib";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const dist = path.join(root, "dist");
const expectedBase = "/password-generator/";
const canonical = "https://qrzzzz.github.io/password-generator/";
const failures = [];

function fail(message) {
  failures.push(message);
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(absolute)));
    } else if (entry.isFile()) {
      files.push(absolute);
    }
  }
  return files;
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, "i"));
  return match?.[1] ?? null;
}

function assertLocalResource(url, label) {
  if (url.startsWith("data:") || url.startsWith("#")) {
    return;
  }
  if (/^https?:\/\//i.test(url) || url.startsWith("//")) {
    fail(`${label} loads an external resource: ${url}`);
    return;
  }
  if (!url.startsWith(expectedBase)) {
    fail(`${label} does not use ${expectedBase}: ${url}`);
  }
}

let files;
try {
  files = await walk(dist);
} catch (error) {
  fail(`dist could not be read: ${error instanceof Error ? error.message : String(error)}`);
  files = [];
}

const indexPath = path.join(dist, "index.html");
let html = "";
try {
  html = await readFile(indexPath, "utf8");
} catch {
  fail("dist/index.html is missing");
}

if (html !== "") {
  if (!html.includes('http-equiv="Content-Security-Policy"')) {
    fail("index.html has no meta Content-Security-Policy");
  }

  const requiredCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'none'",
    "connect-src 'none'",
    "worker-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
  for (const directive of requiredCsp) {
    if (!html.includes(directive)) {
      fail(`CSP is missing: ${directive}`);
    }
  }

  if (!html.includes(`<link rel="canonical" href="${canonical}"`)) {
    fail(`canonical must be ${canonical}`);
  }

  const scriptTags = html.match(/<script\b[^>]*>/gi) ?? [];
  for (const tag of scriptTags) {
    const source = attribute(tag, "src");
    if (source === null) {
      fail(`inline script found: ${tag.slice(0, 100)}`);
    } else {
      assertLocalResource(source, "script");
    }
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const relation = attribute(tag, "rel")?.toLowerCase() ?? "";
    if (!["stylesheet", "icon", "preload", "modulepreload"].includes(relation)) {
      continue;
    }
    const href = attribute(tag, "href");
    if (href !== null) {
      assertLocalResource(href, `link rel=${relation}`);
    }
  }

  const imageTags = html.match(/<img\b[^>]*>/gi) ?? [];
  for (const tag of imageTags) {
    const source = attribute(tag, "src");
    if (source !== null) {
      assertLocalResource(source, "image");
    }
  }
}

const textualExtensions = new Set([".css", ".html", ".js", ".json", ".svg", ".txt", ".xml"]);
const textFiles = files.filter((file) => textualExtensions.has(path.extname(file).toLowerCase()));
const textEntries = await Promise.all(
  textFiles.map(async (file) => [file, await readFile(file, "utf8")]),
);
const combinedText = textEntries.map(([, text]) => text).join("\n");

if (/(["'(=])\/assets\//.test(combinedText)) {
  fail("a root /assets/ path was found; project assets must use /password-generator/assets/");
}
if (/Math\.random\s*\(/.test(combinedText)) {
  fail("Math.random() was found in the production bundle");
}
if (/sourceMappingURL\s*=/.test(combinedText)) {
  fail("a sourceMappingURL was found in the production bundle");
}

const mapFiles = files.filter((file) => file.toLowerCase().endsWith(".map"));
if (mapFiles.length > 0) {
  fail(`source map files found: ${mapFiles.map((file) => path.relative(dist, file)).join(", ")}`);
}

const analyticsMarkers = [
  "google-analytics.com",
  "googletagmanager.com",
  "plausible.io",
  "analytics.umami.is",
  "api.segment.io",
  "cdn.segment.com",
  "mixpanel.com",
  "sentry.io",
];
for (const marker of analyticsMarkers) {
  if (combinedText.toLowerCase().includes(marker)) {
    fail(`analytics or telemetry domain found: ${marker}`);
  }
}

for (const [file, text] of textEntries) {
  const extension = path.extname(file).toLowerCase();
  if (extension === ".css") {
    if (/@import\s+(?:url\()?\s*["']?https?:\/\//i.test(text)) {
      fail(`external stylesheet import found in ${path.relative(dist, file)}`);
    }
    if (
      /@font-face\b/i.test(text) ||
      /url\([^)]*\.(?:woff2?|ttf|otf)(?:[?#][^)]*)?\)/i.test(text)
    ) {
      fail(`font resource found in ${path.relative(dist, file)} while font-src is none`);
    }
  }
  if (extension === ".js" && /console\.(?:log|debug|info|trace)\s*\(/.test(text)) {
    fail(`development console logging found in ${path.relative(dist, file)}`);
  }
}

const forbiddenFixtures = [
  "Kx7#Wm4_qR9%te2P",
  "TestPassword123!",
  "correct horse battery staple",
  "not-a-real-result",
];
for (const fixture of forbiddenFixtures) {
  if (combinedText.includes(fixture)) {
    fail(`test password fixture found in the production bundle: ${fixture}`);
  }
}

const javascriptFiles = files.filter((file) => file.toLowerCase().endsWith(".js"));
const cssFiles = files.filter((file) => file.toLowerCase().endsWith(".css"));
const gzipSize = async (fileList) => {
  const buffers = await Promise.all(fileList.map((file) => readFile(file)));
  return buffers.reduce((total, buffer) => total + gzipSync(buffer).byteLength, 0);
};

const [javascriptGzip, cssGzip] = await Promise.all([
  gzipSize(javascriptFiles),
  gzipSize(cssFiles),
]);
const javascriptBudget = 80 * 1024;
const cssBudget = 15 * 1024;
if (javascriptGzip > javascriptBudget) {
  fail(`JavaScript gzip budget exceeded: ${javascriptGzip} bytes > ${javascriptBudget} bytes`);
}
if (cssGzip > cssBudget) {
  fail(`CSS gzip budget exceeded: ${cssGzip} bytes > ${cssBudget} bytes`);
}

if (failures.length > 0) {
  console.error("dist audit failed:\n");
  for (const message of failures) {
    console.error(`- ${message}`);
  }
  process.exitCode = 1;
} else {
  const totalBytes = (await Promise.all(files.map(async (file) => (await stat(file)).size))).reduce(
    (total, size) => total + size,
    0,
  );
  console.log(
    `dist audit passed (${files.length} files, ${totalBytes} bytes; JS ${javascriptGzip} gzip, CSS ${cssGzip} gzip)`,
  );
}
