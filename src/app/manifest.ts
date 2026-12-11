import type { MetadataRoute } from "next";
import { THEME_COLORS } from "@/lib/theme-colors";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kanbanary",
    short_name: "Kanbanary",
    description: "Quadros, colunas e cards para times pequenos",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: THEME_COLORS.light,
    background_color: THEME_COLORS.light,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
