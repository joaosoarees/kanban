"use client";

import { SearchX } from "lucide-react";
import { primaryButton } from "@/components/button-styles";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useBoardSearch } from "@/features/boards/components/search/board-search";
import {
  replaceBoardFilter,
  useBoardFilter,
} from "@/features/boards/hooks/use-board-filter";
import { isFilterActive, NO_FILTER } from "@/features/boards/lib/board-filter";
import { cn } from "@/lib/utils";

type NoSearchResultsProps = {
  visibleCardCount: number | null;
};

export function NoSearchResults({ visibleCardCount }: NoSearchResultsProps) {
  const search = useBoardSearch();
  const hasFilter = isFilterActive(useBoardFilter());
  if (search.status !== "done" || visibleCardCount !== 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 flex justify-center px-3 sm:top-28 sm:px-6">
      <div className="pointer-events-auto w-full max-w-md wrap-anywhere">
        <EmptyState
          icon={SearchX}
          title={`Nenhum card com “${search.text.trim()}”`}
          description={
            hasFilter
              ? "A busca olha o título e a descrição dos cards deste quadro, junto com os filtros ativos."
              : "A busca olha o título e a descrição dos cards deste quadro."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={search.clear}
                className={cn("h-11 px-4 sm:h-9", primaryButton)}
              >
                Limpar busca
              </Button>
              {hasFilter && (
                <Button
                  variant="outline"
                  onClick={() => {
                    replaceBoardFilter(NO_FILTER);
                  }}
                  className="h-11 px-4 sm:h-9"
                >
                  Limpar filtros
                </Button>
              )}
            </div>
          }
        />
      </div>
    </div>
  );
}
