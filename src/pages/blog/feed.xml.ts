import { published, settings } from "../../lib/content";
import { articleFeed } from "../../lib/article-feed";

export function GET() {
  const config = settings();
  return articleFeed({
    title: config.title + " — Blog",
    description: "Najnowsze artykuły i poradniki ogólnopolskie.",
    sitePath: "/blog/",
    feedPath: "/blog/feed.xml",
    posts: published().filter((post) => post.scope !== "sosnowiec"),
  });
}
