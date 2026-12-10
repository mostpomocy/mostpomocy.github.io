import { pages, pagePath, siteURL } from "../../../lib/content";
import { pageFeed } from "../../../lib/page-feed";
import { canonicalMatches, indexable } from "../../../lib/schema.mjs";
export function getStaticPaths() {
  return pages()
    .filter(
      (page) =>
        indexable(page) &&
        page.section === "sosnowiec" &&
        canonicalMatches(page, siteURL(pagePath(page))),
    )
    .map((page) => ({ params: { slug: page.slug }, props: { page } }));
}
export function GET({ props }: any) {
  return pageFeed(props.page);
}
