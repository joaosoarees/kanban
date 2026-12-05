"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBoardSearch } from "@/features/boards/components/search/board-search";
import { cn } from "@/lib/utils";

type SearchFailureProps = {
  className?: string;
};

export function SearchFailure({ className }: SearchFailureProps) {
  const search = useBoardSearch();
  if (search.status !== "failed") {
    return null;
  }

  return (
    <div role="alert" className={cn("items-center gap-2", className)}>
      <p className="flex min-w-0 items-center gap-1.5 text-[13px]/5 text-danger-text">
        <CircleAlert aria-hidden className="size-3.5 shrink-0" />
        Não deu para buscar nas descrições.
      </p>
      <Button
        variant="ghost"
        onClick={search.retry}
        className="h-11 shrink-0 px-3 sm:h-8 sm:px-2.5"
      >
        Tentar de novo
      </Button>
    </div>
  );
}
