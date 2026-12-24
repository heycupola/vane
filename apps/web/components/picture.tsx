"use client";

import { type ChangeEvent, startTransition, useEffect, useRef, useState } from "react";
import { PICTURE_BYTES } from "@/lib/picture";

/** The side the picture is kept at, and the smaller ones to fall back on when that is too heavy. */
const SIDES = [192, 128, 96];

/** The middle square of whatever was chosen, drawn small. Null when it cannot be read as a picture. */
async function shrink(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const from = Math.min(image.naturalWidth, image.naturalHeight);
    if (!from) return null;
    for (const side of SIDES) {
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.imageSmoothingQuality = "high";
      context.drawImage(
        image,
        (image.naturalWidth - from) / 2,
        (image.naturalHeight - from) / 2,
        from,
        from,
        0,
        0,
        side,
        side,
      );
      // A browser that cannot write WebP answers with a PNG, which is kept as well.
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.9));
      const kept = blob?.type === "image/webp" || blob?.type === "image/png";
      if (blob && kept && blob.size <= PICTURE_BYTES) {
        return new File([blob], "picture", { type: blob.type });
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A project's picture, and the way to choose another. Whatever is chosen is drawn down to a small
 * square here, in the browser, so what the form sends is always a picture the server keeps.
 */
export function Picture({ src }: { src: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);

  // Once the form is sent, the picture shown is the one that was saved. The two change in one
  // step, so the picture from before is never seen in between.
  useEffect(() => {
    const form = input.current?.form;
    const clear = () => startTransition(() => setChosen(null));
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);
  useEffect(
    () => () => {
      if (chosen) URL.revokeObjectURL(chosen);
    },
    [chosen],
  );

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    const file = field.files?.[0];
    if (!file) return;
    // The form never holds the file as it was chosen, however soon it is sent.
    field.value = "";
    const small = await shrink(file);
    if (!small) {
      setChosen(null);
      setProblem(true);
      return;
    }
    const files = new DataTransfer();
    files.items.add(small);
    field.files = files.files;
    setChosen(URL.createObjectURL(small));
    setProblem(false);
  }

  const shown = chosen ?? src;
  return (
    <>
      <label className="picture" title="Choose a picture">
        <input
          ref={input}
          type="file"
          name="picture"
          accept="image/*"
          aria-label="Picture"
          className="sr-only"
          onChange={choose}
        />
        {shown ? <img src={shown} alt="" /> : <span aria-hidden="true">+</span>}
      </label>
      {problem && (
        <p role="alert" className="col-span-full text-[0.8125rem] font-medium text-down">
          That file could not be read as a picture. Try a PNG or a JPEG.
        </p>
      )}
    </>
  );
}
