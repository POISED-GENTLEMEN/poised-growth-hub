import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

const SHOPIFY_DOMAIN = "poised-growth-hub-rfqhl.myshopify.com";
const SHOPIFY_API_VERSION = "2025-07";
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;

const QUERY = `
  query Products($first: Int!) {
    products(first: $first) {
      edges {
        node {
          id
          handle
          title
          description
          productType
          tags
          onlineStoreUrl
          priceRange {
            minVariantPrice { amount currencyCode }
          }
          featuredImage { url altText }
        }
      }
    }
  }
`;

export default defineTool({
  name: "list_products",
  title: "List Poised Gentlemen products",
  description:
    "List products available in the Poised Gentlemen Shopify catalog (Essence fragrances, Young-G apparel, bundles). Returns title, handle, price, and description.",
  inputSchema: {
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Number of products to return (default 20, max 50)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ limit }) => {
    const token =
      (globalThis as any).process?.env?.SHOPIFY_STOREFRONT_TOKEN ??
      "a68886fc37f05f0f157a3c8b2057d4dc";
    const res = await fetch(SHOPIFY_STOREFRONT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": token,
      },
      body: JSON.stringify({ query: QUERY, variables: { first: limit ?? 20 } }),
    });
    if (!res.ok) {
      const body = await res.text();
      return {
        content: [{ type: "text", text: `Shopify error ${res.status}: ${body}` }],
        isError: true,
      };
    }
    const json = await res.json();
    const products = (json?.data?.products?.edges ?? []).map((e: any) => ({
      handle: e.node.handle,
      title: e.node.title,
      description: e.node.description,
      productType: e.node.productType,
      tags: e.node.tags,
      price: e.node.priceRange?.minVariantPrice,
      image: e.node.featuredImage?.url ?? null,
      url: `https://poisedgentlemen.com/shop/`,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(products, null, 2) }],
      structuredContent: { products },
    };
  },
});
