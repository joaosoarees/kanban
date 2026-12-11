"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";
import { THEME_COLORS } from "@/lib/theme-colors";

const THEME_COLOR_TAGS = 'meta[name="theme-color"]';

export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  const color =
    resolvedTheme === "light" || resolvedTheme === "dark"
      ? THEME_COLORS[resolvedTheme]
      : null;

  useEffect(() => {
    function paintTags() {
      if (color === null) {
        return;
      }
      for (const tag of document.querySelectorAll<HTMLMetaElement>(
        THEME_COLOR_TAGS,
      )) {
        if (tag.content !== color) {
          tag.content = color;
        }
      }
    }

    paintTags();
    const observer = new MutationObserver(paintTags);
    observer.observe(document.head, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
    };
  }, [color]);

  return null;
}
