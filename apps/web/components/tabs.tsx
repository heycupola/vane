"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { PageLink } from "@/components/page-link";

const PAGES = [
  { segment: null, path: "", name: "Services" },
  { segment: "design", path: "/design", name: "Design" },
  { segment: "settings", path: "/settings", name: "Settings" },
];

/** The pages of a project, in its band. The one that is open is a piece of the ground. */
export function Tabs({ slug }: { slug: string }) {
  const open = useSelectedLayoutSegment();
  return (
    <nav className="tabs" aria-label="Project">
      {PAGES.map(({ segment, path, name }) => (
        <PageLink
          key={name}
          href={`/dashboard/${encodeURIComponent(slug)}${path}`}
          aria-current={segment === open ? "page" : undefined}
        >
          {name}
        </PageLink>
      ))}
    </nav>
  );
}
