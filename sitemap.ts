import type { MetadataRoute } from "next";
import { getServices } from "@/lib/data";
import { site } from "@/lib/site";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalog = await getServices();
  return [
    "",
    "/consultas",
    "/sobre",
    "/contato",
    "/perguntas-frequentes",
    ...catalog.map((s) => `/consultas/${s.slug}`),
  ].map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "monthly",
    priority: path === "" ? 1 : 0.7,
  }));
}
