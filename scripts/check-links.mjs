import fs from "node:fs";
import path from "node:path";

const outputDirectory = path.resolve("dist");
const siteOrigin = "https://mostpomocy.pl";
const fileExtensions = /\.(?:xml|txt|ico|png|jpg|pdf|webp|svg|ics)$/i;

function isInternalLinkWithoutSlash(href) {
  const value = href.trim();
  if (!value || value.startsWith("#")) return false;

  let pathname;
  if (value.startsWith("//")) {
    const url = new URL(value, siteOrigin);
    if (url.origin !== siteOrigin) return false;
    pathname = url.pathname;
  } else if (/^[a-z][a-z\d+.-]*:/i.test(value)) {
    const url = new URL(value);
    if (url.origin !== siteOrigin) return false;
    pathname = url.pathname;
  } else {
    pathname = value.split(/[?#]/, 1)[0];
  }

  return Boolean(pathname) && !pathname.endsWith("/") && !fileExtensions.test(pathname);
}

function htmlFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return htmlFiles(entryPath);
    return entry.isFile() && entry.name.endsWith(".html") ? [entryPath] : [];
  });
}

if (!fs.existsSync(outputDirectory)) {
  throw new Error("Brak katalogu dist/. Uruchom astro build przed kontrolą linków.");
}

const failures = [];
for (const file of htmlFiles(outputDirectory)) {
  const html = fs.readFileSync(file, "utf8");
  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])(.*?)\1/gi)) {
    if (isInternalLinkWithoutSlash(match[2])) {
      failures.push(`${path.relative(outputDirectory, file)}: href="${match[2]}"`);
    }
  }
}

if (failures.length) {
  console.error("Wewnętrzne linki bez końcowego ukośnika:");
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Sprawdzono linki w dist/**/*.html: brak wewnętrznych href bez końcowego ukośnika.");
}
