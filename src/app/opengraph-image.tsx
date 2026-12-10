import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { LinkPreviewImage } from "@/components/link-preview-image";

export const alt = "Kanbanary: quadros, colunas e cards para times pequenos.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadFonts() {
  "use cache";
  cacheLife("max");
  const fontsDir = join(process.cwd(), "src/assets/fonts");
  const files = await Promise.all([
    readFile(join(fontsDir, "Geist-Medium.ttf")),
    readFile(join(fontsDir, "Geist-SemiBold.ttf")),
  ]);
  return files.map((file) => new Uint8Array(file));
}

export default async function OpengraphImage() {
  const [medium, semiBold] = (await loadFonts()).map(
    (bytes) => bytes.slice().buffer,
  );

  return new ImageResponse(<LinkPreviewImage />, {
    ...size,
    fonts: [
      { name: "Geist", data: medium, weight: 500, style: "normal" },
      { name: "Geist", data: semiBold, weight: 600, style: "normal" },
    ],
  });
}
