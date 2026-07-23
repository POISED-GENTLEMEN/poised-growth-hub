import { defineTool } from "@lovable.dev/mcp-js";

export default defineTool({
  name: "site_info",
  title: "Poised Gentlemen site info",
  description:
    "Return a summary of Poised Gentlemen: mission, Four Pillars framework (Integrity, Strength, Emotional Intelligence, Discipline), audience, and canonical site sections with URLs.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const info = {
      brand: "Poised Gentlemen",
      founder: "David Rachal III (CEO[G])",
      tagline: "Refined standards for today's men — and those raising the next generation.",
      framework: {
        name: "Four Pillars",
        pillars: ["Integrity", "Strength", "Emotional Intelligence", "Discipline"],
        acronym: "POISED",
      },
      sections: [
        { name: "Home", url: "https://poisedgentlemen.com/" },
        { name: "Shop", url: "https://poisedgentlemen.com/shop/" },
        { name: "Essence Collection", url: "https://poisedgentlemen.com/essence/" },
        { name: "Codex (articles)", url: "https://poisedgentlemen.com/codex/" },
        { name: "Programs", url: "https://poisedgentlemen.com/programs/" },
        { name: "Schools", url: "https://poisedgentlemen.com/schools/" },
        { name: "For Moms & Mentors", url: "https://poisedgentlemen.com/for-moms-mentors/" },
        { name: "EQ Assessment", url: "https://poisedgentlemen.com/eq-assessment/" },
        { name: "About", url: "https://poisedgentlemen.com/about/" },
        { name: "Contact", url: "https://poisedgentlemen.com/contact/" },
      ],
    };
    return {
      content: [{ type: "text", text: JSON.stringify(info, null, 2) }],
      structuredContent: info,
    };
  },
});
