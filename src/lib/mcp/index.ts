import { defineMcp } from "@lovable.dev/mcp-js";
import listProducts from "./tools/list-products";
import listCodexArticles from "./tools/list-codex-articles";
import getCodexArticle from "./tools/get-codex-article";
import siteInfo from "./tools/site-info";

export default defineMcp({
  name: "poised-gentlemen-mcp",
  title: "Poised Gentlemen",
  version: "0.1.0",
  instructions:
    "Public tools for Poised Gentlemen. Use `site_info` for an overview of the brand and site sections, `list_products` for the Shopify catalog (Essence fragrances, Young-G apparel, bundles), and `list_codex_articles` / `get_codex_article` for authority-hub content on the Four Pillars (Integrity, Strength, Emotional Intelligence, Discipline).",
  tools: [siteInfo, listProducts, listCodexArticles, getCodexArticle],
});
