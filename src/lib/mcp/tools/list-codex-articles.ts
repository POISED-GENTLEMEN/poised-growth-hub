import { defineTool } from "@lovable.dev/mcp-js";
import { codexArticles } from "../../codexArticles";

export default defineTool({
  name: "list_codex_articles",
  title: "List Codex articles",
  description:
    "List all Poised Gentlemen Codex articles (authority hub on leadership, character, and modern masculinity). Returns slug, title, pillar, and description for each.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const items = codexArticles.map((a) => ({
      slug: a.slug,
      title: a.title,
      shortTitle: a.shortTitle,
      pillar: a.pillar,
      description: a.description,
      url: `https://poisedgentlemen.com/codex/${a.slug}/`,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(items, null, 2) }],
      structuredContent: { articles: items },
    };
  },
});
