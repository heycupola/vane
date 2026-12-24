"use client";

import Link from "next/link";
import { type ComponentProps, useState } from "react";

/**
 * A link to a page of the dashboard. It fetches the page as soon as it is pointed at, touched or
 * tabbed to, so by the time it is pressed the page is usually there.
 */
export function PageLink(link: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [near, setNear] = useState(false);
  const approach = () => setNear(true);
  return (
    <Link
      {...link}
      prefetch={near ? true : null}
      onPointerEnter={approach}
      onTouchStart={approach}
      onFocus={approach}
    />
  );
}
