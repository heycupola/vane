import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alerts } from "@/components/alerts";
import { Badge } from "@/components/badge";
import { Domains } from "@/components/domain";
import { ActionForm, SubmitButton } from "@/components/form";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/db";
import { deleteProject } from "../../actions";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkout?: string; domain?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Settings · ${(await params).slug}` };
}

/** What is set once and then left alone: where the page is, who hears of trouble, and the way out. */
export default async function SettingsPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const found = await getProject(user.id, (await params).slug);
  if (!found) notFound();
  const { project, domains } = found;
  const { checkout, domain } = await searchParams;

  return (
    <>
      <PlanNotice checkout={checkout} connecting={Boolean(domain)} />
      <main className="sp-wrap pt-10 pb-24">
        <Domains
          project={project}
          domains={domains}
          bought={Number(checkout?.match(/^domain-(\d+)$/)?.[1] ?? 0)}
          wanted={domain}
        />

        <Alerts project={project} email={user.email} />

        <Badge project={project} />

        <section className="pt-16">
          <ActionForm action={deleteProject} hidden={{ project: project.id }}>
            <SubmitButton
              className="quiet text-[0.9375rem] hover:text-down"
              confirm={`Delete ${project.name} and its status page? Its history cannot be restored.${domains.length > 0 ? " Its domains are disconnected, and extra ones are no longer paid for." : ""}`}
            >
              Delete project
            </SubmitButton>
          </ActionForm>
        </section>
      </main>
    </>
  );
}
