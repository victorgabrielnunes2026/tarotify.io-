import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/conta",
        "/agendar",
        "/contratar",
        "/api",
        "/auth",
        "/entrar",
        "/termos-de-uso",
        "/politica-de-privacidade",
        "/cancelamento",
      ],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
