import type { MetadataRoute } from "next";
import { getSite } from "@/lib/site";

/** Open to every crawler, AI ones included. Copies that must stay out of search say so per page. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { url } = await getSite();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${url}/sitemap.xml`,
  };
}
