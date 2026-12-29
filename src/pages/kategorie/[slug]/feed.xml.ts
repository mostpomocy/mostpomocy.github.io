import { published, rows, settings } from "../../../lib/content";
import { articleFeed } from "../../../lib/article-feed";

export function getStaticPaths() {
  return rows("categories").map((category) => ({
    params: { slug: category.slug },
    props: { category },
  }));
}

export function GET({ props }: any) {
  const { category } = props;
  const config = settings();
  return articleFeed({
    title: config.title + " — " + category.name,
    description: category.description,
    sitePath: `/kategorie/${category.slug}/`,
    feedPath: `/kategorie/${category.slug}/feed.xml`,
    posts: published().filter(
      (post) =>
        post.scope !== "sosnowiec" && post.category_id === category.id,
    ),
  });
}
