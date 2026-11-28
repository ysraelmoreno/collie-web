import { blogIndexMetadata } from "@/components/blog/BlogIndex";
import { blogPostMetadata } from "@/components/blog/BlogPost";
import { docMetadata } from "@/components/docs/DocPage";
import { indexMetadata } from "@/components/posts/FeaturesIndex";
import { postMetadata } from "@/components/posts/Post";
import { getDictionary, localeMetadata, locales, ogImagePath } from "@/i18n";
import { postSlugs } from "@/i18n/posts";
import { listPosts } from "@/lib/blog";
import { docSlugs } from "@/lib/docs";
import { ogCard } from "@/lib/og";
import type { Metadata } from "next";

export const dynamic = "force-static";
export const dynamicParams = false;

const EYEBROW: [RegExp, Record<"en" | "pt", string>][] = [
  [/\/docs\//, { en: "DOCS", pt: "DOCS" }],
  [/\/features/, { en: "FEATURES", pt: "FUNCIONALIDADES" }],
  [/\/blog/, { en: "BLOG", pt: "BLOG" }],
  [/\/changelog/, { en: "CHANGELOG", pt: "CHANGELOG" }],
];

/** Every page's OG card, keyed by its image path. Titles come from the pages' own metadata. */
function cards() {
  const out = new Map<string, { eyebrow: string; title: string }>();
  for (const l of locales) {
    const dict = getDictionary(l);
    const add = (m: Metadata) => {
      const url = m.openGraph?.url;
      if (!url || typeof m.title !== "string") return;
      const page = new URL(String(url)).pathname;
      const eyebrow =
        EYEBROW.find(([re]) => re.test(page))?.[1][l] ?? dict.hero.eyebrow;
      const title = m.title.replace(/ — Collie( Docs)?$/, "");
      out.set(ogImagePath(page), { eyebrow, title });
    };
    // Home: the hero line, not the <title>.
    out.set(ogImagePath(l === "en" ? "/" : "/pt"), {
      eyebrow: dict.hero.eyebrow,
      title: dict.hero.title.slice(0, 2).join(" "),
    });
    add(localeMetadata(l, "changelog"));
    add(localeMetadata(l, "next"));
    add(indexMetadata(l));
    add(blogIndexMetadata(l));
    postSlugs.forEach((s) => add(postMetadata(l, s)));
    docSlugs().forEach((s) => add(docMetadata(l, s.split("/"))));
    listPosts(l).forEach((p) => add(blogPostMetadata(l, p.slug)));
  }
  return out;
}

export function generateStaticParams() {
  return [...cards().keys()].map((p) => ({
    path: p.replace(/^\/og\//, "").split("/"),
  }));
}

export async function GET(
  _: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const card = cards().get(`/og/${(await params).path.join("/")}`);
  if (!card) return new Response("Not found", { status: 404 });
  return ogCard(card);
}
