import { feedEntries, settings, siteURL } from "../../lib/discovery";
import { renderRSS } from "../../lib/page-news.mjs";

export function GET() {
  const config = settings();
  return new Response(
    renderRSS({
      title: config.title + " — Sosnowiec",
      description: "Nowe artykuły, podstrony, wydarzenia i galerie z Sosnowca.",
      site: config.site_url,
      feed: siteURL("/sosnowiec/feed.xml"),
      items: feedEntries("sosnowiec"),
    }),
    {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
    },
  );
}
