import type { Project } from "@repo/db";
import { pageAddress } from "@/lib/domains";
import { CopyButton } from "./copy-button";

/** The project's status as a picture for its README. */
export function Badge({ project }: { project: Project }) {
  const address = pageAddress(project);
  const page = `${address.startsWith("localhost") ? "http" : "https"}://${address}`;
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
