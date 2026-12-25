import { published, rows, settings } from "../../../lib/content";
import { articleFeed } from "../../../lib/article-feed";

export function getStaticPaths() {
  return rows("tags").map((tag) => ({
    params: { slug: tag.slug },
    props: { tag },
  }));
}

export function GET({ props }: any) {
  const { tag } = props;
  const config = settings();
  return articleFeed({
    title: config.title + " — #" + tag.name,
    description: tag.description,
    sitePath: `/tagi/${tag.slug}/`,
    feedPath: `/tagi/${tag.slug}/feed.xml`,
    posts: published().filter(
      (post) => post.scope !== "sosnowiec" && post.tags?.includes(tag.id),
    ),
  });
}
