"use client";

import { type Design, DESIGNS, designName, type Status } from "@repo/db";
import { Mark, Rig } from "@repo/ui/components/vane";
import { startTransition, useActionState, useEffect, useLayoutEffect, useState } from "react";
import { saveLook } from "@/app/dashboard/actions";
import { inWeather, type Row, type Weather, weatherNow } from "@/lib/preview";
import { Picture } from "./picture";
import { Preview } from "./preview";

/** How a status page looks and what it says about its project. */
export type Look = {
  design: Design | null;
  description: string;
  link: string;
  /** Where the picture is, or null without one. */
  picture: string | null;
};

const WEATHER: { value: Weather; label: string }[] = [
  { value: "up", label: "Up" },
  { value: "degraded", label: "Degraded" },
  { value: "down", label: "Down" },
];

/**
 * The design page: the status page as it would look, and what can be changed about how it looks.
 * A change shows in the preview at once and nowhere else. Nothing is public until it is saved, and
 * all of it is saved together.
 */
export function Designer({
  project,
  name,
  saved,
  rows,
  statuses,
  sample,
  checked,
}: {
  /** The id of the project. Never the project itself: it has a secret in it. */
  project: string;
  name: string;
  saved: Look;
  rows: Row[];
  /** The status of every service, in their order. */
  statuses: Status[];
  /** Whether the services in the preview are made up, for a project that has none yet. */
  sample: boolean;
  checked: string;
}) {
  // Only what was changed is kept here, so what is saved shows through wherever nothing was.
  const [edits, setEdits] = useState<Partial<Look>>({});
  // The preview opens as the page is now. Any other weather is tried out on it.
  const [weather, setWeather] = useState<Weather>(() => weatherNow(statuses));
  // A new picture field for every round of changes: the one before may still hold a file.
  const [round, setRound] = useState(0);
  const [{ error, tries, saves }, submit, pending] = useActionState(
    async (previous: { error?: string; tries: number; saves: number }, data: FormData) => {
      const error = (await saveLook(null, data))?.error;
      return { error, tries: previous.tries + 1, saves: previous.saves + (error ? 0 : 1) };
    },
    { error: undefined, tries: 0, saves: 0 },
  );
  // What went wrong is said until something is changed about it.
  const [answered, setAnswered] = useState(0);

  const look = { ...saved, ...edits };
  const dirty = (Object.keys(edits) as (keyof Look)[]).some((key) => edits[key] !== saved[key]);

  function edit(change: Partial<Look>) {
    setEdits((before) => ({ ...before, ...change }));
    setAnswered(tries);
  }
  function discard() {
    setEdits({});
    setRound((before) => before + 1);
    setAnswered(tries);
  }

  // Only once the page that came back is in place: by then what was tried out is what is saved,
  // and letting go of it changes nothing on the screen.
  useLayoutEffect(() => {
    if (saves === 0) return;
    setEdits({});
    setRound((before) => before + 1);
  }, [saves]);

  // A picture that was chosen is held by the browser until it is let go.
  const chosen = typeof edits.picture === "string" ? edits.picture : null;
  useEffect(
    () => () => {
      if (chosen) URL.revokeObjectURL(chosen);
    },
    [chosen],
  );

  return (
    <form
      className="look"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || !dirty) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
    >
      <input type="hidden" name="project" value={project} />
      {edits.picture === null && <input type="hidden" name="remove" value="picture" />}

      <div className="viewer">
        <Preview
          design={look.design}
          statuses={inWeather(statuses, weather)}
          name={name}
          description={look.description}
          link={look.link}
          picture={look.picture}
          checked={checked}
          rows={rows}
        />
        <div className="under">
          {/* The same three marks that set a service by hand. Here they are tried out, never saved. */}
          <div className="weather">
            <span className="label">Preview</span>
            <div className="by-hand" role="group" aria-label="Weather in the preview">
              {WEATHER.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={weather === value}
                  onClick={() => setWeather(value)}
                >
                  <Mark status={value} />
                </button>
              ))}
            </div>
          </div>
          {sample && <p className="data text-soft">Sample services</p>}
        </div>
      </div>

      <div className="controls">
        <section>
          {/* The page is named Design already. What its first head adds is which one. */}
          <h2 className="head label">
            <span className="sr-only">Design: </span>
            {designName(look.design)}
          </h2>
          <div className="palette" role="radiogroup" aria-label="Design of the status page">
            {[null, ...DESIGNS].map((key) => (
              <label key={key ?? ""} title={designName(key)}>
                <input
                  type="radio"
                  name="design"
                  value={key ?? ""}
                  checked={look.design === key}
                  onChange={() => edit({ design: key })}
                  aria-label={designName(key)}
                  className="sr-only"
                />
                <span className="sky swatch" data-status="up" data-design={key ?? undefined}>
                  <Rig />
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="profile">
          <h2 className="head label">Profile</h2>
          <div>
            <Picture
              key={round}
              src={look.picture}
              onChoose={(url) => {
                if (url) return edit({ picture: url });
                // Nothing was chosen after all, so the picture is the saved one again.
                setEdits((before) => {
                  const rest = { ...before };
                  delete rest.picture;
                  return rest;
                });
              }}
            />
            {look.picture && (
              <button
                type="button"
                className="quiet text-[0.9375rem]"
                onClick={() => {
                  setRound((before) => before + 1);
                  edit({ picture: null });
                }}
              >
                Remove
              </button>
            )}
          </div>
          <textarea
            name="description"
            // As many lines as the longest description takes, for a browser whose fields do not grow.
            rows={4}
            maxLength={160}
            value={look.description}
            onChange={(event) =>
              edit({ description: event.currentTarget.value.replace(/\n/g, " ") })
            }
            onKeyDown={(event) => {
              // It is one line, however long: the return key saves, as in the field under it.
              if (event.key !== "Enter") return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            placeholder="Description"
            aria-label="Description"
            autoComplete="off"
            className="field"
          />
          <input
            name="link"
            inputMode="url"
            maxLength={2048}
            value={look.link}
            onChange={(event) => edit({ link: event.currentTarget.value })}
            placeholder="https://acme.com"
            aria-label="Link to the project"
            autoComplete="off"
            className="field font-mono text-[0.75rem]"
          />
        </section>
      </div>

      {/* Its place is kept while there is nothing to save, so nothing moves when there is. */}
      <div className="savebar" data-shown={dirty}>
        {error && answered !== tries ? (
          <p role="alert" className="text-[0.8125rem] font-medium text-down">
            {error}
          </p>
        ) : (
          <p className="label text-soft">Unsaved changes</p>
        )}
        <div className="flex items-center gap-6">
          <button
            type="button"
            className="quiet text-[0.9375rem]"
            disabled={pending}
            onClick={discard}
          >
            Discard
          </button>
          <button type="submit" className="button" disabled={pending} aria-busy={pending}>
            Save
          </button>
        </div>
      </div>
    </form>
  );
}
