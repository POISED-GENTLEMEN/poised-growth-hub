import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { codexArticles } from "../../codexArticles";

export default defineTool({
  name: "get_codex_article",
  title: "Get a Codex article",
  description:
    "Fetch the full contents of a Poised Gentlemen Codex article by slug — intro, pillar, and FAQ Q&A pairs.",
  inputSchema: {
    slug: z.string().min(1).describe("Article slug, e.g. 'modern-masculinity'."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ slug }) => {
    const article = codexArticles.find((a) => a.slug === slug);
    if (!article) {
      return {
        content: [{ type: "text", text: `No Codex article found with slug "${slug}".` }],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(article, null, 2) }],
      structuredContent: { article },
    };
  },
});
