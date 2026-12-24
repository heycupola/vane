"use client";

import { useEffect, useRef } from "react";

/**
 * A time in the reader's own time zone, sent as Unix seconds. Only the browser knows the zone, so
 * the time is changed as the form is read.
 */
export function TimeField({ name, label }: { name: string; label: string }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const field = input.current;
    const form = field?.form;
    if (!field || !form) return;
    const change = ({ formData }: FormDataEvent) => {
      if (field.value) formData.set(name, String(Math.floor(Date.parse(field.value) / 1000)));
    };
    form.addEventListener("formdata", change);
    return () => form.removeEventListener("formdata", change);
  }, [name]);
  return (
    <label className="grid gap-1.5">
      <span className="label text-soft">{label}</span>
      <input ref={input} type="datetime-local" name={name} className="field" />
    </label>
  );
}
