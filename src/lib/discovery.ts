import { canonicalMatches, indexable } from "./schema.mjs";
import {
  galleryPath,
  published,
  pages,
  rows,
  settings,
  siteURL,
  pagePath,
} from "./content";
export const xml = (v: unknown) =>
  String(v ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
export function discoverable() {
  const posts = published().filter(
    (post) =>
      indexable(post) &&
      canonicalMatches(post, siteURL(`/artykuly/${post.slug}/`)),
  );
  return [
    { path: "/", updated: "" },
    { path: "/blog/", updated: "" },
    { path: "/mapa-strony/", updated: "" },
    { path: "/sosnowiec/", updated: "" },
    { path: "/sosnowiec/blog/", updated: "" },
    { path: "/sosnowiec/galeria/", updated: "" },
    ...rows("local_categories").map((c) => ({
      path: `/sosnowiec/kategorie/${c.slug}/`,
      updated: "",
    })),
    { path: "/od-czego-zaczac/", updated: "" },
    { path: "/dostepnosc/", updated: "" },
    { path: "/obserwuj/", updated: "" },
    { path: "/narzedzia/", updated: "" },
    ...["qr", "szukaj", "wydarzenia", "galeria", "do-pobrania"].map(
      (slug) => ({ path: `/${slug}/`, updated: "" }),
    ),
    ...rows("events")
      .filter(
        (event) =>
          indexable(event) &&
          canonicalMatches(event, siteURL(`/wydarzenia/${event.slug}/`)),
      )
      .map((e) => ({
        path: `/wydarzenia/${e.slug}/`,
        updated: e.updated_at || e.published_at,
      })),
    ...rows("galleries")
      .filter(
        (e) =>
          indexable(e) &&
          e.scope !== "sosnowiec" &&
          canonicalMatches(e, siteURL(galleryPath(e))),
      )
      .map((e) => ({
        path: galleryPath(e),
        updated: e.updated_at || e.published_at,
      })),
    ...rows("galleries")
      .filter(
        (e) =>
          indexable(e) &&
          e.scope === "sosnowiec" &&
          canonicalMatches(e, siteURL(galleryPath(e))),
      )
      .map((e) => ({
        path: galleryPath(e),
        updated: e.updated_at || e.published_at,
      })),
    ...rows("places")
      .filter((p) => p.status === "published")
      .map((p) => ({
        path: `/sosnowiec/instytucje/${p.slug || p.id}/`,
        updated: "",
      })),
    ...rows("authors").map((a) => ({
      path: `/autorzy/${a.slug}/`,
      updated: "",
    })),
    ...posts.map((p) => ({
      path: `/artykuly/${p.slug}/`,
      updated: p.updated_at || p.published_at,
    })),
    ...pages()
      .filter(
        (p) =>
          indexable(p) &&
          p.section !== "sosnowiec" &&
          canonicalMatches(p, siteURL(pagePath(p))),
      )
      .map((p) => ({
        path: pagePath(p),
        updated: p.updated_at || p.published_at,
      })),
    ...pages()
      .filter(
        (p) =>
          indexable(p) &&
          p.section === "sosnowiec" &&
          canonicalMatches(p, siteURL(pagePath(p))),
      )
      .map((p) => ({
        path: pagePath(p),
        updated: p.updated_at || p.published_at,
      })),
    ...rows("categories")
      .filter((c) => posts.some((p) => p.category_id === c.id))
      .map((c) => ({ path: `/kategorie/${c.slug}/`, updated: "" })),
    ...rows("tags")
      .filter((t) =>
        posts.some((p) => p.scope !== "sosnowiec" && p.tags.includes(t.id)),
      )
      .map((t) => ({ path: `/tagi/${t.slug}/`, updated: "" })),
    ...rows("tags")
      .filter((t) =>
        posts.some((p) => p.scope === "sosnowiec" && p.tags.includes(t.id)),
      )
      .map((t) => ({ path: `/sosnowiec/tagi/${t.slug}/`, updated: "" })),
  ];
}
export { published, pages, settings, siteURL, pagePath };

// One publication feed includes newly published content, not utility/category pages.
export function feedEntries(scope: "general" | "sosnowiec" = "general") {
  return [
    ...published()
      .filter(
        (p) =>
          indexable(p) &&
          p.scope === scope &&
          canonicalMatches(p, siteURL(`/artykuly/${p.slug}/`)),
      )
      .map((p) => ({
        title: p.title,
        description: p.excerpt,
        url: siteURL(`/artykuly/${p.slug}/`),
        date: p.published_at || p.updated_at,
      })),
    ...pages()
      .filter(
        (p) =>
          indexable(p) &&
          p.section === scope &&
          canonicalMatches(p, siteURL(pagePath(p))),
      )
      .map((p) => ({
        title: p.title,
        description: p.excerpt,
        url: siteURL(pagePath(p)),
        date: p.published_at || p.updated_at,
      })),
    ...rows("events")
      .filter(
        (p) =>
          indexable(p) &&
          p.scope === scope &&
          canonicalMatches(p, siteURL(`/wydarzenia/${p.slug}/`)),
      )
      .map((p) => ({
        title: p.title,
        description: p.excerpt,
        url: siteURL(`/wydarzenia/${p.slug}/`),
        date: p.published_at || p.updated_at,
      })),
    ...rows("galleries")
      .filter(
        (p) =>
          indexable(p) &&
          p.scope === scope &&
          canonicalMatches(p, siteURL(galleryPath(p))),
      )
      .map((p) => ({
        title: p.title,
        description: p.excerpt,
        url: siteURL(galleryPath(p)),
        date: p.published_at || p.updated_at,
      })),
    ...(scope === "sosnowiec"
      ? rows("places")
          .filter((place) => place.status === "published")
          .map((place) => ({
            title: place.name,
            description: place.description,
            url: siteURL(`/sosnowiec/instytucje/${place.slug || place.id}/`),
            date: place.verified_at,
          }))
      : []),
  ].sort(
    (a, b) =>
      Date.parse(b.date || "1970-01-01") - Date.parse(a.date || "1970-01-01"),
  );
}
