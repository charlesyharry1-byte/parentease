import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(root, "public", "ParentEase-logo.png");
const outDir = path.join(root, "public", "icons");
const background = { r: 255, g: 255, b: 255, alpha: 1 };

const { data, info } = await sharp(sourcePath)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const isInk = (x, y) => {
  const i = (y * info.width + x) * 4;
  return data[i + 3] > 20 && (data[i] > 18 || data[i + 1] > 18 || data[i + 2] > 18);
};

let minX = info.width;
let minY = info.height;
let maxX = 0;
let maxY = 0;

for (let y = 0; y < info.height; y += 1) {
  for (let x = 0; x < 187; x += 1) {
    if (!isInk(x, y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}

if (maxX < minX || maxY < minY) {
  throw new Error("Could not find the ParentEase mark in ParentEase-logo.png");
}

const mark = await sharp(sourcePath)
  .extract({
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  })
  .png()
  .toBuffer();

async function writeIcon(filename, size) {
  const pad = Math.round(size * 0.2);
  const inner = size - pad * 2;
  const resized = await sharp(mark)
    .resize(inner, inner, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background,
    },
  })
    .composite([{ input: resized, gravity: "centre" }])
    .flatten({ background })
    .png()
    .toFile(path.join(outDir, filename));
}

await mkdir(outDir, { recursive: true });
await writeIcon("icon-192x192.png", 192);
await writeIcon("icon-512x512.png", 512);
await writeIcon("apple-touch-icon.png", 180);

console.log("Generated ParentEase PWA icons in public/icons");
