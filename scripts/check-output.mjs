import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { validate } from "./validate.mjs";
import {
  canonicalMatches,
  indexable,
  visible,
} from "../src/lib/schema.mjs";
const all = validate();
const homePage = fs.readFileSync("dist/index.html", "utf8");
assert.match(homePage, /Pilny apel wolontariuszy w Sosnowcu/);
assert.match(homePage, /href="\/sosnowiec\/ratujemy-zbiorke\/"/);
assert.doesNotMatch(homePage, /news\.google\.com\/swg\/js/);
const subscriptionArticle = all.posts.find((post) => visible(post));
assert.ok(subscriptionArticle);
const subscriptionArticleHtml = fs.readFileSync(
  `dist/artykuly/${subscriptionArticle.slug}/index.html`,
  "utf8",
);
assert.match(subscriptionArticleHtml, /swg-standard-button="subscription"/);
assert.match(subscriptionArticleHtml, /news\.google\.com\/swg\/js/);
assert.match(
  fs.readFileSync("dist/regulamin/index.html", "utf8"),
  /Newsletter i subskrypcja Google/,
);
let files = [];
function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = path.join(dir, f.name);
    if (f.isDirectory()) walk(name);
    else if (name.endsWith(".html")) files.push(name);
  }
}
walk("dist");
let links = 0;
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(
    html,
    /href="\/sosnowiec\/ratujemy-(?:\/|["?#])/,
    `${file}: urwany link do zbiórki`,
  );
  assert.match(html, /<html[^>]*lang="pl"/);
  assert.match(html, /<title>/);
  assert.match(html, /<link[^>]*rel="canonical"/);
  for (const match of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    const url = match[1];
    const dest = path.join("dist", decodeURIComponent(url));
    assert.ok(
      fs.existsSync(dest) ||
        fs.existsSync(path.join(dest, "index.html")) ||
        fs.existsSync(dest + ".html"),
      `${file}: brak ${url}`,
    );
    links++;
  }
  for (const data of html.matchAll(
    /<script type="application\/ld\+json">(.*?)<\/script>/gs,
  ))
    assert.doesNotThrow(() => JSON.parse(data[1]));
}
for (const f of [
  "sitemap.xml",
  "feed.xml",
  "robots.txt",
  "llms.txt",
  "CNAME",
  "404.html",
])
  assert.ok(fs.existsSync("dist/" + f));
assert.ok(!fs.existsSync("dist/api"));
const map = fs.readFileSync("dist/sitemap.xml", "utf8");
assert.doesNotMatch(map, /\/admin\//);
const sitemapLocs = Array.from(map.matchAll(/<loc>(.*?)<\/loc>/g), (m) => m[1]);
for (const loc of sitemapLocs) assert.doesNotMatch(loc, /\s/);
const sitemapURLs = Array.from(
  map.matchAll(/<loc>([^<]+)<\/loc>/g),
  (m) => m[1],
);
assert.ok(sitemapURLs.includes("https://mostpomocy.pl/artykuly/"));
assert.ok(
  !sitemapURLs.includes(
    "https://mostpomocy.pl/artykuly/iii-gala-pieczy-zastepczej-w-sosnowcu/",
  ),
);
// Fail a deployment if an indexable canonical route was omitted from discovery.
if (all.settings[0].allow_indexing) for (const file of files) {
  const html = fs.readFileSync(file, 'utf8');
  if (/content="noindex/.test(html)) continue;
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const route = new URL('/' + path.relative('dist', file).replace(/index\.html$/, ''), all.settings[0].site_url).href;
  if (canonical === route) assert.ok(sitemapURLs.includes(canonical), `Brak publicznej strony w mapie: ${route}`);
}
assert.match(map, /xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
assert.ok(fs.existsSync('dist/mapa-strony/index.html'));
const localPosts = all.posts
  .filter((post) => indexable(post) && post.scope === "sosnowiec")
  .sort(
    (a, b) =>
      Date.parse(b.published_at || b.updated_at) -
      Date.parse(a.published_at || a.updated_at),
  );
for (const post of localPosts)
  assert.ok(
    sitemapURLs.includes(
      `https://mostpomocy.pl/artykuly/${post.slug}/`,
    ),
    `Brak lokalnego artykułu w mapie XML: ${post.title}`,
  );
assert.ok(!sitemapURLs.some((url) => url.endsWith("/feed.xml")));
const localHome = fs.readFileSync("dist/sosnowiec/index.html", "utf8");
const latestSection = localHome.match(
  /<section class="local-latest-articles"[^>]*>([\s\S]*?)<\/section>/,
);
assert.ok(latestSection, "Brak najnowszych artykułów na stronie Sosnowca");
const latestCards = [
  ...latestSection[1].matchAll(/<article class="article-card"[\s\S]*?<\/article>/g),
];
assert.equal(latestCards.length, Math.min(3, localPosts.length));
for (const [index, post] of localPosts.slice(0, 3).entries()) {
  const articleLink = `href="/artykuly/${post.slug}/"`;
  assert.ok(
    latestCards[index][0].includes(articleLink),
    `Najnowsze artykuły nie są we właściwej kolejności: ${post.title}`,
  );
}
assert.match(latestSection[1], /href="\/sosnowiec\/blog\/"/);
assert.match(latestSection[1], /href="\/sosnowiec\/feed\.xml"/);
const localBlog = fs.readFileSync("dist/sosnowiec/blog/index.html", "utf8");
const blogCards = [
  ...localBlog.matchAll(/<article class="article-card"[\s\S]*?<\/article>/g),
];
assert.equal(blogCards.length, localPosts.length);
for (const [index, post] of localPosts.entries())
  assert.ok(
    blogCards[index][0].includes(`href="/artykuly/${post.slug}/"`),
    `Blog Sosnowiec nie pokazuje artykułów od najnowszego: ${post.title}`,
  );
const localFeed = fs.readFileSync("dist/sosnowiec/feed.xml", "utf8");
const publicationFeed = fs.readFileSync("dist/feed.xml", "utf8");
for (const post of all.posts) {
  const url = `https://mostpomocy.pl/artykuly/${post.slug}/`;
  const expected = indexable(post) && canonicalMatches(post, url);
  const feed = post.scope === "sosnowiec" ? localFeed : publicationFeed;
  assert.equal(
    sitemapURLs.includes(url),
    expected,
    `Sitemap nie zgadza się ze statusem artykułu: ${post.title}`,
  );
  assert.equal(
    feed.includes(`<link>${url}</link>`),
    expected,
    `RSS nie zgadza się ze statusem artykułu: ${post.title}`,
  );
}
for (const post of localPosts)
  assert.ok(
    localFeed.includes(`/artykuly/${post.slug}/`),
    `Brak lokalnego artykułu w RSS: ${post.title}`,
  );
const collectionPage = all.pages.find(
  (page) => page.slug === "ratujemy-zbiorke" && page.section === "sosnowiec",
);
assert.ok(collectionPage, "Brak strony zbiórki żywności w Sosnowcu");
const collectionURL = "https://mostpomocy.pl/sosnowiec/ratujemy-zbiorke/";
assert.ok(
  sitemapURLs.includes(collectionURL),
  "Strona zbiórki nie jest w mapie XML",
);
assert.ok(
  localFeed.includes(`<link>${collectionURL}</link>`),
  "Strona zbiórki nie jest w sosnowieckim RSS",
);
const collectionHTML = fs.readFileSync(
  "dist/sosnowiec/ratujemy-zbiorke/index.html",
  "utf8",
);
assert.match(collectionHTML, /<title>Zbiórka żywności w Sosnowcu/);
assert.match(
  collectionHTML,
  /<link rel="canonical" href="https:\/\/mostpomocy\.pl\/sosnowiec\/ratujemy-zbiorke\/">/,
);
assert.doesNotMatch(collectionHTML, /<meta name="robots" content="noindex/);
assert.doesNotMatch(
  collectionHTML,
  /href="https:\/\/mostpomocy\.pl\/sosnowiec\/ratujemy-zbiorke\/feed\.xml"/,
);
assert.match(collectionHTML, /Zbiórka trwa/);
assert.match(collectionHTML, /godzin przyjmowania darów ani daty zakończenia/);
assert.doesNotMatch(collectionHTML, /przed świętami|godziny podamy w aktualnościach/);
assert.ok(!fs.existsSync("dist/sosnowiec/ratujemy-zbiorke/feed.xml"));
const searchHTML = fs.readFileSync("dist/szukaj/index.html", "utf8");
assert.match(searchHTML, /Zbiórka żywności w Sosnowcu/);
assert.match(searchHTML, /\/sosnowiec\/ratujemy-zbiorke\//);
const searchData = JSON.parse(
  searchHTML.match(
    /<script[^>]*id="search-data"[^>]*>([\s\S]*?)<\/script>/,
  )?.[1] || "null",
);
assert.ok(Array.isArray(searchData), "Brak statycznego indeksu wyszukiwarki");
for (const post of all.posts) {
  const url = `/artykuly/${post.slug}/`;
  assert.equal(
    searchData.some((entry) => entry.url === url),
    indexable(post) &&
      canonicalMatches(post, `https://mostpomocy.pl${url}`),
    `Wyszukiwarka nie zgadza się ze statusem artykułu: ${post.title}`,
  );
}
for (const page of all.pages) {
  const url = `/${page.section === "sosnowiec" ? "sosnowiec/" : ""}${page.slug}/`;
  assert.equal(
    searchData.some((entry) => entry.url === url),
    indexable(page) &&
      canonicalMatches(page, `https://mostpomocy.pl${url}`),
    `Wyszukiwarka nie zgadza się ze statusem podstrony: ${page.title}`,
  );
}
const htmlSitemap = fs.readFileSync("dist/mapa-strony/index.html", "utf8");
assert.match(htmlSitemap, /Kanały RSS/);
assert.match(htmlSitemap, /href="\/sosnowiec\/feed\.xml"/);
assert.match(fs.readFileSync('dist/admin/index.html', 'utf8'), /Asystent SEO/);
const dashboardHTML = fs.readFileSync("dist/admin/index.html", "utf8");
assert.match(dashboardHTML, /Artykuły, RSS i wyszukiwarki/);
assert.match(dashboardHTML, /obecności artykułu w Google News/);
assert.match(dashboardHTML, /Stan publikacji/);
assert.match(dashboardHTML, /Gotowość publikacji/);
assert.equal(
  sitemapURLs.length,
  new Set(sitemapURLs).size,
  "Powtórzony adres w mapie",
);
for (const address of sitemapURLs) {
  const url = new URL(address);
  assert.equal(url.origin, new URL(all.settings[0].site_url).origin);
  assert.equal(url.protocol, "https:");
  const destination = path.join(
    "dist",
    decodeURIComponent(url.pathname),
    "index.html",
  );
  assert.ok(
    fs.existsSync(destination),
    `Mapa wskazuje brakującą stronę: ${address}`,
  );
  const html = fs.readFileSync(destination, "utf8");
  assert.ok(
    html.includes(`<link rel="canonical" href="${address}">`),
    `Mapa wskazuje inny adres niż canonical: ${address}`,
  );
  assert.doesNotMatch(html, /content="noindex/, address);
}
assert.ok(
  !sitemapURLs.some((address) => new URL(address).pathname === "/bez-stygmy/"),
);
assert.match(
  fs.readFileSync("dist/robots.txt", "utf8"),
  /Sitemap: https:\/\/mostpomocy\.pl\/sitemap\.xml/,
);
const robots = fs.readFileSync("dist/robots.txt", "utf8");
assert.match(robots, /Disallow: \/cdn-cgi\//);
assert.match(robots, /Disallow: \/\*feed\.xml\$/);
assert.ok(!fs.existsSync("dist/polityka-prywatnosci/feed.xml"));

const publishedArticleURLs = all.posts
  .filter(
    (post) =>
      indexable(post) &&
      canonicalMatches(post, `https://mostpomocy.pl/artykuly/${post.slug}/`),
  )
  .map((post) => `https://mostpomocy.pl/artykuly/${post.slug}/`);
const sitemapArticleURLs = sitemapURLs.filter(
  (url) =>
    url.startsWith("https://mostpomocy.pl/artykuly/") &&
    url !== "https://mostpomocy.pl/artykuly/" &&
    url !==
      "https://mostpomocy.pl/artykuly/iii-gala-pieczy-zastepczej-w-sosnowcu/",
);
assert.equal(sitemapArticleURLs.length, publishedArticleURLs.length);
for (const url of publishedArticleURLs)
  assert.ok(sitemapArticleURLs.includes(url), `Brak artykułu w sitemapie: ${url}`);
assert.ok(fs.existsSync("dist/artykuly/index.html"));
const articleHub = fs.readFileSync("dist/artykuly/index.html", "utf8");
assert.equal(
  (articleHub.match(/class="article-card"/g) || []).length,
  all.posts.filter((post) => visible(post)).length,
);
assert.doesNotMatch(articleHub, /content="noindex/);
assert.match(
  fs.readFileSync("dist/blog/index.html", "utf8"),
  /href="https:\/\/mostpomocy\.pl\/blog\/feed\.xml"/,
);
const articlesFeed = fs.readFileSync("dist/artykuly/feed.xml", "utf8");
assert.match(articlesFeed, /<rss version="2\.0"/);
assert.match(
  articlesFeed,
  /atom:link href="https:\/\/mostpomocy\.pl\/artykuly\/feed\.xml"/,
);
const blogFeed = fs.readFileSync("dist/blog/feed.xml", "utf8");
assert.match(blogFeed, /<rss version="2\.0"/);
assert.match(
  blogFeed,
  /atom:link href="https:\/\/mostpomocy\.pl\/blog\/feed\.xml"/,
);
for (const category of all.categories) {
  const html = fs.readFileSync(
    `dist/kategorie/${category.slug}/index.html`,
    "utf8",
  );
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.ok(fs.existsSync(`dist/kategorie/${category.slug}/feed.xml`));
}
for (const tag of all.tags) {
  const html = fs.readFileSync(`dist/tagi/${tag.slug}/index.html`, "utf8");
  assert.match(html, /<meta name="robots" content="noindex, follow">/);
  assert.ok(fs.existsSync(`dist/tagi/${tag.slug}/feed.xml`));
}
for (const pathname of ["blog", "artykuly", "sosnowiec"])
  assert.doesNotMatch(
    fs.readFileSync(`dist/${pathname}/index.html`, "utf8"),
    /<meta name="robots" content="noindex/,
  );
const feedFiles = [];
function findFeeds(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) findFeeds(file);
    else if (entry.name === "feed.xml")
      feedFiles.push(path.relative("dist", file).split(path.sep).join("/"));
  }
}
findFeeds("dist");
const expectedFeeds = [
  "feed.xml",
  "blog/feed.xml",
  "artykuly/feed.xml",
  "sosnowiec/feed.xml",
  ...all.categories.map((category) => `kategorie/${category.slug}/feed.xml`),
  ...all.tags.map((tag) => `tagi/${tag.slug}/feed.xml`),
].sort();
assert.deepEqual(feedFiles.sort(), expectedFeeds);

for (const post of all.posts) {
  const exists = fs.existsSync(`dist/artykuly/${post.slug}/index.html`);
  assert.equal(exists, visible(post), post.slug);
}
assert.match(
  fs.readFileSync("dist/admin/index.html", "utf8"),
  /app\.pagescms\.org/,
);
console.log(
  `Sprawdzono ${files.length} stron HTML, ${links} odnośników lokalnych, dane JSON-LD, mapę i wykluczenie szkiców.`,
);
assert.match(map, /https:\/\/mostpomocy\.pl\/sosnowiec-bez-stygmy\//);
assert.match(map, /https:\/\/mostpomocy\.pl\/sosnowiec\/przemoc\//);
const archive = fs.readFileSync("dist/sosnowiec-bez-stygmy/index.html", "utf8");
assert.doesNotMatch(archive, /content="noindex/);
assert.match(
  fs.readFileSync("dist/bez-stygmy/index.html", "utf8"),
  /http-equiv="refresh"/,
);
for (const page of all.pages) {
  const target = `dist/${page.section === "sosnowiec" ? "sosnowiec/" : ""}${page.slug}/index.html`;
  assert.equal(fs.existsSync(target), visible(page), target);
}

for (const post of all.posts.filter((p) => visible(p))) {
  const html = fs.readFileSync(`dist/artykuly/${post.slug}/index.html`, "utf8");
  assert.ok(post.seo_title && post.seo_description, `Brak SEO: ${post.title}`);
  assert.match(html, /<meta property="og:image" content="https:\/\//);
  assert.ok(fs.existsSync(`dist/og/${post.slug}.png`));
  if (post.tiles.length) assert.match(html, /class="content-tile"/);
  if (post.top_images.length) {
    const topImagesPosition = html.indexOf('class="article-top-images"');
    const bodyPosition = html.indexOf('<article class="art-body">') >= 0
      ? html.indexOf('<article class="art-body">')
      : html.indexOf('<article class="prose">');
    const topImagesSection = html.match(
      /<section class="article-top-images"[^>]*>([\s\S]*?)<\/section>/,
    );
    assert.ok(topImagesPosition >= 0, `Brak zdjęć u góry: ${post.title}`);
    assert.ok(
      topImagesPosition < bodyPosition,
      `Zdjęcia nie są u góry: ${post.title}`,
    );
    assert.ok(topImagesSection, `Brak sekcji zdjęć u góry: ${post.title}`);
    assert.equal(
      (topImagesSection[1].match(/<img\b/g) || []).length,
      post.top_images.length,
      `Nie wszystkie główne zdjęcia są wyświetlane: ${post.title}`,
    );
    assert.doesNotMatch(
      topImagesSection[1],
      /<figcaption\b/,
      `Główne zdjęcia mają widoczne podpisy: ${post.title}`,
    );
  }
  const relatedGalleries = all.galleries.filter(
    (gallery) =>
      visible(gallery) &&
      gallery.scope === post.scope &&
      ((post.gallery_ids || []).includes(gallery.id) ||
        (gallery.related_post_ids || []).includes(post.id)),
  );
  const expectedPhotoCount = new Set(
    [
      ...post.images,
      ...relatedGalleries.flatMap((gallery) => gallery.images),
    ].map((image) => image.src),
  ).size;
  const articleGalleries = [...html.matchAll(/class="photo-gallery"/g)];
  assert.equal(articleGalleries.length, expectedPhotoCount ? 1 : 0, post.title);
  if (expectedPhotoCount) {
    const galleryPosition = articleGalleries[0].index ?? -1;
    const bodyPosition = html.indexOf('<article class="prose">');
    assert.ok(
      galleryPosition > bodyPosition,
      `Galeria nie jest pod treścią: ${post.title}`,
    );
    assert.equal(
      (html.match(/data-photo-index=/g) || []).length,
      expectedPhotoCount,
      `Nie wszystkie zdjęcia są w podglądzie galerii: ${post.title}`,
    );
    assert.match(html, /data-photo-previous/);
    assert.match(html, /data-photo-next/);
  }
}
for (const gallery of all.galleries.filter((item) => visible(item))) {
  const route = `${gallery.scope === "sosnowiec" ? "sosnowiec/" : ""}galeria/${gallery.slug}`;
  const html = fs.readFileSync(`dist/${route}/index.html`, "utf8");
  assert.equal(
    (html.match(/data-photo-index=/g) || []).length,
    gallery.images.length,
    `Nie wszystkie zdjęcia są w podglądzie galerii: ${gallery.title}`,
  );
  assert.match(html, /data-photo-previous/);
  assert.match(html, /data-photo-next/);
}
assert.ok(!fs.existsSync("dist/sw.js"));
assert.ok(!fs.existsSync("dist/manifest.webmanifest"));
console.log("Sprawdzono SEO, obrazy udostępniania i powiązane dane artykułów.");

for (const file of files)
  assert.doesNotMatch(
    fs.readFileSync(file, "utf8"),
    /cdn\.onesignal\.com|OneSignalSDK\.page/,
    "Publiczna strona nie może ładować dawnego dostawcy push",
  );
for (const page of [
  "szukaj",
  "wydarzenia",
  "galeria",
  "do-pobrania",
])
  assert.ok(fs.existsSync(`dist/${page}/index.html`));
for (const removed of ["aplikacja", "zapisane", "offline", "nowosci"])
  assert.ok(!fs.existsSync(`dist/${removed}/index.html`));
assert.ok(fs.existsSync("dist/sosnowiec/galeria/index.html"));

const homepageSEO = fs.readFileSync("dist/index.html", "utf8");
assert.match(homepageSEO, /rel="icon"[^>]*href="\/favicon.png"/);
const iconPNG = fs.readFileSync("dist/favicon.png");
assert.equal(iconPNG.readUInt32BE(16), 96);
assert.equal(iconPNG.readUInt32BE(20), 96);
for (const question of all.settings[0].faq) {
  assert.ok(homepageSEO.includes(question.question));
  assert.ok(homepageSEO.includes(question.answer));
}
const homepageData = [
  ...homepageSEO.matchAll(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
  ),
].map((match) => JSON.parse(match[1]));
const faqData = homepageData.find((data) => data["@type"] === "FAQPage");
if (all.settings[0].faq.length)
  assert.equal(faqData.mainEntity.length, all.settings[0].faq.length);

// Page RSS is restricted to the approved set of public feed routes.
for (const page of all.pages) {
  const pathname = `/${page.section === "sosnowiec" ? "sosnowiec/" : ""}${page.slug}/`;
  const url = "https://mostpomocy.pl" + pathname;
  const isDiscoverable =
    indexable(page) && canonicalMatches(page, url);
  assert.equal(
    sitemapURLs.includes(url),
    isDiscoverable,
    `Sitemap nie zgadza się ze statusem podstrony: ${page.title}`,
  );
  assert.ok(
    !fs.existsSync(`dist${pathname}feed.xml`),
    `Nieoczekiwany kanał RSS podstrony: ${page.title}`,
  );
  if (indexable(page)) {
    if (page.section === "sosnowiec")
      assert.ok(!publicationFeed.includes(`<link>${url}</link>`));
    else
      assert.equal(
        publicationFeed.includes(`<link>${url}</link>`),
        isDiscoverable,
        `RSS nie zgadza się ze statusem podstrony: ${page.title}`,
      );
  }
  if (!isDiscoverable)
    assert.ok(
      !publicationFeed.includes(`<link>${url}</link>`),
      `Nieopublikowana podstrona w RSS: ${url}`,
    );
}
