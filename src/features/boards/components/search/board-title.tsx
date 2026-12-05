"use client";

import type { ReactNode } from "react";
import { useBoardSearch } from "@/features/boards/components/search/board-search";
import { cn } from "@/lib/utils";

export function BoardTitle({ children }: { children: ReactNode }) {
  const search = useBoardSearch();
  const isFieldOpen = search.isFieldOpen || search.text !== "";

  return (
    <h1
      className={cn(
        "min-w-0 truncate text-lg font-semibold tracking-tight max-sm:flex-1 sm:text-xl",
        isFieldOpen && "max-md:sr-only",
      )}
    >
      {children}
    </h1>
  );
}
