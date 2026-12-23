import type { MetadataRoute } from "next";
import { getSite } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { url } = await getSite();
  return [{ url: `${url}/` }];
}
