"use client";

import { type ChangeEvent, useState } from "react";
import { PICTURE_BYTES } from "@/lib/picture";

/** The side the picture is kept at, and the smaller ones to fall back on when that is too heavy. */
const SIDES = [192, 128, 96] as const;

/** What the browser is asked to offer. It may still refuse one of these when it is chosen. */
const KINDS = "image/png,image/jpeg,image/webp,image/avif,image/heic,image/gif,image/svg+xml";

/**
 * The middle square of a picture at the largest side it is kept at. A photo is unpacked and made
 * small away from the page, which would stand still for as long as that takes. What cannot go
 * that way, like an SVG, is drawn from the page itself.
 */
async function square(file: File, image: HTMLImageElement): Promise<CanvasImageSource | null> {
  const { naturalWidth: width, naturalHeight: height } = image;
  const from = Math.min(width, height);
  if (!from) return null;
  const crop = [(width - from) / 2, (height - from) / 2, from, from] as const;
  const [side] = SIDES;
  try {
    return await createImageBitmap(file, ...crop, {
      resizeWidth: side,
      resizeHeight: side,
      resizeQuality: "high",
    });
  } catch {
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, ...crop, 0, 0, side, side);
    return canvas;
  }
}

/** The middle square of whatever was chosen, drawn small. Null when it cannot be read as a picture. */
async function shrink(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    // Loading reads the size of a picture. Unlike decoding, it does not unpack it.
    await new Promise((done, failed) => {
      image.onload = done;
      image.onerror = failed;
      image.src = url;
    });
    const picture = await square(file, image);
    if (!picture) return null;
    for (const side of SIDES) {
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.imageSmoothingQuality = "high";
      context.drawImage(picture, 0, 0, side, side);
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
 * square here, in the browser, so what the form sends is always a picture the server keeps. The
 * form is told what was chosen, to show it wherever else the picture goes: null when the choice
 * could not be read, and the field is empty again.
 */
export function Picture({
  src,
  onChoose,
}: {
  src: string | null;
  onChoose: (url: string | null) => void;
}) {
  const [problem, setProblem] = useState(false);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    const file = field.files?.[0];
    if (!file) return;
    // The form never holds the file as it was chosen, however soon it is sent.
    field.value = "";
    const small = await shrink(file);
    setProblem(!small);
    if (!small) {
      onChoose(null);
      return;
    }
    const files = new DataTransfer();
    files.items.add(small);
    field.files = files.files;
    onChoose(URL.createObjectURL(small));
  }

  return (
    <>
      <label className="picker">
        <span className="picture">
          <input
            type="file"
            name="picture"
            accept={KINDS}
            aria-label="Picture"
            className="sr-only"
            onChange={choose}
          />
          {src ? (
            <img src={src} alt="" width={40} height={40} />
          ) : (
            <span aria-hidden="true">+</span>
          )}
        </span>
        Picture
      </label>
      {problem && (
        <p role="alert" className="text-[0.8125rem] font-medium text-down">
          That file could not be read as a picture. Try a PNG or a JPEG.
        </p>
      )}
    </>
  );
}
