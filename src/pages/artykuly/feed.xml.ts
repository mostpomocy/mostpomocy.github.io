import { published, settings } from "../../lib/content";
import { articleFeed } from "../../lib/article-feed";

export function GET() {
  const config = settings();
  return articleFeed({
    title: config.title + " — wszystkie artykuły",
    description: "Najnowsze artykuły i poradniki MostPomocy.",
    sitePath: "/artykuly/",
    feedPath: "/artykuly/feed.xml",
    posts: published(),
  });
}
