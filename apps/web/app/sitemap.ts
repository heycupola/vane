import type { MetadataRoute } from "next";
import { BILLING } from "@/lib/plan";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = BILLING ? ["", "privacy", "terms", "refunds"] : [""];
  return paths.map((path) => ({ url: `${SITE_URL}/${path}` }));
}
