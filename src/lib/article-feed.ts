import { siteURL, type RecordData } from "./content";
import { renderRSS } from "./page-news.mjs";
import { canonicalMatches, indexable } from "./schema.mjs";

type ArticleFeedOptions = {
  title: string;
  description: string;
  sitePath: string;
  feedPath: string;
  posts: RecordData[];
};

export function articleFeed({
  title,
  description,
  sitePath,
  feedPath,
  posts,
}: ArticleFeedOptions) {
  const items = posts
    .filter(
      (post) =>
        indexable(post) &&
        canonicalMatches(post, siteURL(`/artykuly/${post.slug}/`)),
    )
    .map((post) => ({
      title: post.title,
      description: post.excerpt,
      url: siteURL(`/artykuly/${post.slug}/`),
      date: post.published_at || post.updated_at,
    }));

  return new Response(
    renderRSS({
      title,
      description,
      site: siteURL(sitePath),
      feed: siteURL(feedPath),
      items,
    }),
    {
      headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
    },
  );
}
