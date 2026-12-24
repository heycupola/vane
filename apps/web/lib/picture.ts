/** The most a project's picture may weigh, and the longest it may be on a side. */
export const PICTURE_BYTES = 64 * 1024;
export const PICTURE_SIDE = 512;

export type PictureType = "image/png" | "image/webp";

const ascii = (bytes: Uint8Array, at: number, word: string) =>
  [...word].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));

/** Width and height of a PNG, from the header every PNG starts with. */
function pngSize(bytes: Uint8Array): [number, number] | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || !signature.every((byte, i) => bytes[i] === byte)) return null;
  if (!ascii(bytes, 12, "IHDR")) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return [view.getUint32(16), view.getUint32(20)];
}

/** Width and height of a WebP that does not move, in any of the three ways WebP writes them. */
function webpSize(bytes: Uint8Array): [number, number] | null {
  if (bytes.length < 30 || !ascii(bytes, 0, "RIFF") || !ascii(bytes, 8, "WEBP")) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (ascii(bytes, 12, "VP8 ")) {
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return [view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff];
  }
  if (ascii(bytes, 12, "VP8L")) {
    if (bytes[20] !== 0x2f) return null;
    const bits = view.getUint32(21, true);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  if (ascii(bytes, 12, "VP8X")) {
    const animated = ((bytes[20] ?? 0) & 0x02) !== 0;
    if (animated) return null;
    const side = (at: number) => view.getUint16(at, true) + ((bytes[at + 2] ?? 0) << 16) + 1;
    return [side(24), side(27)];
  }
  return null;
}

/**
 * What kind of picture these bytes are, when it is one we keep: a small PNG or WebP. Those are
 * the kinds a browser only ever draws. An SVG can carry a script, so it is never kept as it is;
 * the dashboard draws whatever was chosen down to one of these two first.
 */
export function pictureType(bytes: Uint8Array): PictureType | null {
  if (bytes.length > PICTURE_BYTES) return null;
  const png = pngSize(bytes);
  const size = png ?? webpSize(bytes);
  if (!size) return null;
  const fits = size.every((side) => side >= 1 && side <= PICTURE_SIDE);
  if (!fits) return null;
  return png ? "image/png" : "image/webp";
}
