import { settings } from "../lib/content";
export function GET() {
  return new Response(
    `User-agent: *\n${settings().allow_indexing ? "Allow: /" : "Disallow: /"}\nDisallow: /cdn-cgi/\nDisallow: /*feed.xml$\n\nSitemap: https://mostpomocy.pl/sitemap.xml\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
