import { describe, expect, test } from "bun:test";
import { PICTURE_BYTES, pictureType } from "./picture";

const bytes = (...parts: (string | number[])[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === "string" ? [...part].map((c) => c.charCodeAt(0)) : part,
    ),
  );
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le16 = (n: number) => [n & 255, n >>> 8];
const le24 = (n: number) => [n & 255, (n >>> 8) & 255, n >>> 16];
const zeros = (length: number) => Array.from({ length }, () => 0);

const png = (width: number, height: number) =>
  bytes(
    [0x89],
    "PNG",
    [0x0d, 0x0a, 0x1a, 0x0a],
    be32(13),
    "IHDR",
    be32(width),
    be32(height),
    [8, 6, 0, 0, 0],
  );
const lossy = (width: number, height: number) =>
  bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8 ",
    [0, 0, 0, 0],
    [0, 0, 0],
    [0x9d, 0x01, 0x2a],
    [...le16(width), ...le16(height)],
  );
const lossless = (width: number, height: number) => {
  const bits = (width - 1) | ((height - 1) << 14);
  return bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8L",
    [0, 0, 0, 0],
    [0x2f],
    [bits & 255, (bits >>> 8) & 255, (bits >>> 16) & 255, bits >>> 24, 0, 0, 0, 0, 0],
  );
};
const extended = (width: number, height: number, flags = 0) =>
  bytes(
    "RIFF",
    [0, 0, 0, 0],
    "WEBP",
    "VP8X",
    [10, 0, 0, 0],
    [flags, 0, 0, 0],
    [...le24(width - 1), ...le24(height - 1)],
  );

describe("pictureType", () => {
  test("keeps a small PNG or WebP", () => {
    expect(pictureType(png(192, 192))).toBe("image/png");
    expect(pictureType(lossy(192, 192))).toBe("image/webp");
    expect(pictureType(lossless(96, 128))).toBe("image/webp");
    expect(pictureType(extended(512, 512))).toBe("image/webp");
  });

  test("refuses a picture that is too large or too heavy", () => {
    expect(pictureType(png(513, 192))).toBeNull();
    expect(pictureType(png(192, 0))).toBeNull();
    expect(pictureType(lossy(192, 600))).toBeNull();
    expect(pictureType(lossless(513, 2))).toBeNull();
    expect(pictureType(extended(4096, 4096))).toBeNull();
    const heavy = new Uint8Array(PICTURE_BYTES + 1);
    heavy.set(png(192, 192));
    expect(pictureType(heavy)).toBeNull();
  });

  test("refuses everything else", () => {
    for (const other of [
      bytes('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      bytes([0xff, 0xd8, 0xff, 0xe0], "\0\x10JFIF", zeros(24)),
      bytes("GIF89a", zeros(30)),
      bytes("RIFF", [0, 0, 0, 0], "WAVE", zeros(24)),
      extended(192, 192, 0x02),
      png(192, 192).slice(0, 20),
      new Uint8Array(0),
    ]) {
      expect(pictureType(other)).toBeNull();
    }
  });
});
