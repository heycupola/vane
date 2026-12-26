import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Alerts } from "@/components/alerts";
import { Badge } from "@/components/badge";
import { Domain } from "@/components/domain";
import { ActionForm, SubmitButton } from "@/components/form";
import { PlanNotice } from "@/components/plan-notice";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/db";
import { deleteProject } from "../../actions";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkout?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Settings · ${(await params).slug}` };
}

/** What is set once and then left alone: where the page is, who hears of trouble, and the way out. */
export default async function SettingsPage({ params, searchParams }: Props) {
  const user = await requireUser();
  const found = await getProject(user.id, (await params).slug);
  if (!found) notFound();
  const { project } = found;
  const { checkout } = await searchParams;

  return (
    <>
      <PlanNotice checkout={checkout} />
      <main className="sp-wrap pt-10 pb-24">
        <Domain project={project} waiting={checkout?.startsWith("domain-") ?? false} />

        <Alerts project={project} />

        <Badge project={project} />

        <section className="pt-16">
          <ActionForm action={deleteProject} hidden={{ project: project.id }}>
            <SubmitButton
              className="quiet text-[0.9375rem] hover:text-down"
              confirm={`Delete ${project.name} and its status page? Its history cannot be restored.`}
            >
              Delete project
            </SubmitButton>
          </ActionForm>
        </section>
      </main>
    </>
  );
}
