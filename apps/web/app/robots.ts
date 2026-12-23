import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Open to every crawler, AI ones included. Copies that must stay out of search say so per page. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
