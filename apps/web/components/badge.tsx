import type { ProjectWithAddress } from "@/lib/db";
import { pageUrl } from "@/lib/domains";
import { CopyButton } from "./copy-button";

/** The project's status as a picture for its README. */
export function Badge({ project }: { project: ProjectWithAddress }) {
  const page = pageUrl(project);
  // A bracket in the name would end the text early.
  const name = project.name.replace(/[[\]\\]/g, "\\$&");
  const markdown = `[![${name} status](${page}/badge.svg)](${page})`;
  return (
    <section className="domain pt-14">
      <h2 className="head label">README badge</h2>
      <div className="row">
        <p className="data truncate">{markdown}</p>
        <CopyButton text={markdown} />
      </div>
    </section>
  );
}
