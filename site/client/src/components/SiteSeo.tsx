import { useEffect, useMemo } from "react";
import { HOLYWATER_PUBLIC_SITE_ORIGIN } from "@shared/runtimeUrls";

const DEFAULT_IMAGE =
  "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Cervejaria-e-Fabrica-25_198e3e8d.jpg";
const SEO_SCRIPT_ID = "holywater-site-jsonld";

type JsonLdValue = Record<string, unknown> | Record<string, unknown>[];

type SiteSeoProps = {
  title: string;
  description: string;
  canonicalPath: string;
  lang?: "pt-BR" | "en";
  image?: string;
  noindex?: boolean;
  jsonLd?: JsonLdValue | null;
};

function upsertMeta(attrName: "name" | "property", attrValue: string, content: string) {
  const selector = `meta[${attrName}="${attrValue}"]`;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function upsertLink(rel: string, href: string) {
  const selector = `link[rel="${rel}"]`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function upsertJsonLd(jsonLd: JsonLdValue | null | undefined) {
  const existing = document.head.querySelector<HTMLScriptElement>(`script#${SEO_SCRIPT_ID}`);
  if (!jsonLd) {
    existing?.remove();
    return;
  }

  const script = existing ?? document.createElement("script");
  script.id = SEO_SCRIPT_ID;
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(jsonLd);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export default function SiteSeo({
  title,
  description,
  canonicalPath,
  lang = "pt-BR",
  image = DEFAULT_IMAGE,
  noindex = false,
  jsonLd = null,
}: SiteSeoProps) {
  const canonicalUrl = useMemo(() => new URL(canonicalPath, HOLYWATER_PUBLIC_SITE_ORIGIN).toString(), [canonicalPath]);
  const robotsContent = noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large";
  const jsonLdString = useMemo(() => (jsonLd ? JSON.stringify(jsonLd) : ""), [jsonLd]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = title;

    upsertMeta("name", "description", description);
    upsertMeta("name", "robots", robotsContent);
    upsertMeta("name", "googlebot", robotsContent);
    upsertMeta("name", "theme-color", "#080d07");
    upsertMeta("property", "og:title", title);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:type", "website");
    upsertMeta("property", "og:url", canonicalUrl);
    upsertMeta("property", "og:image", image);
    upsertMeta("property", "og:site_name", "Holy Water");
    upsertMeta("property", "og:locale", lang === "en" ? "en_US" : "pt_BR");
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", title);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", image);
    upsertLink("canonical", canonicalUrl);

    if (jsonLdString) {
      upsertJsonLd(JSON.parse(jsonLdString) as JsonLdValue);
    } else {
      upsertJsonLd(null);
    }
  }, [canonicalUrl, description, image, jsonLdString, lang, robotsContent, title]);

  return null;
}
