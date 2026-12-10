import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LinkPreviewImage } from "@/components/link-preview-image";

export const alt = "Kanbanary: quadros, colunas e cards para times pequenos.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontsDir = join(process.cwd(), "src/assets/fonts");

export default async function OpengraphImage() {
  const [medium, semiBold] = await Promise.all([
    readFile(join(fontsDir, "Geist-Medium.ttf")),
    readFile(join(fontsDir, "Geist-SemiBold.ttf")),
  ]);

  return new ImageResponse(<LinkPreviewImage />, {
    ...size,
    fonts: [
      { name: "Geist", data: medium, weight: 500, style: "normal" },
      { name: "Geist", data: semiBold, weight: 600, style: "normal" },
    ],
  });
}
