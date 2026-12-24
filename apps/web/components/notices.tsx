import type { Notice, Project } from "@repo/db";
import { postNotice, removeNotice } from "@/app/dashboard/actions";
import { NOTICE_LENGTH, noticeTime } from "@/lib/notices";
import { ActionForm, SubmitButton } from "./form";
import { TimeField } from "./time-field";

/** What visitors are told in words: planned maintenance, or word on an incident. */
export function Notices({
  project,
  notices,
  now,
}: {
  project: Project;
  notices: Notice[];
  now: number;
}) {
  return (
    <section className="notices pt-14">
      <h2 className="head label">Notices</h2>
      {notices.map((notice) => (
        <article key={notice.id} className="row">
          <p className="data text-soft">{noticeTime(notice, now)}</p>
          <p className="wrap-anywhere whitespace-pre-line">{notice.text}</p>
          <ActionForm action={removeNotice} hidden={{ project: project.id, notice: notice.id }}>
            <SubmitButton className="quiet text-[0.9375rem]">Remove</SubmitButton>
          </ActionForm>
        </article>
      ))}
      <ActionForm action={postNotice} hidden={{ project: project.id }} className="row">
        <textarea
          name="text"
          required
          rows={2}
          maxLength={NOTICE_LENGTH}
          placeholder="Notice"
          aria-label="Notice"
          className="field"
        />
        <TimeField name="starts_at" label="Start (optional)" />
        <TimeField name="ends_at" label="End (optional)" />
        <SubmitButton className="button">Post notice</SubmitButton>
      </ActionForm>
    </section>
  );
}
