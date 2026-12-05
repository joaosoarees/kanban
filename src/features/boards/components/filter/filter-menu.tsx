"use client";

import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FilterOptions } from "@/features/boards/components/filter/filter-options";
import { useBoardSearch } from "@/features/boards/components/search/board-search";
import { BoardSearchField } from "@/features/boards/components/search/board-search-field";
import { SearchFailure } from "@/features/boards/components/search/search-failure";
import {
  replaceBoardFilter,
  useBoardFilter,
} from "@/features/boards/hooks/use-board-filter";
import {
  activeFilterCount,
  NO_FILTER,
} from "@/features/boards/lib/board-filter";
import { cn } from "@/lib/utils";

function clearFilter() {
  replaceBoardFilter(NO_FILTER);
}

function dragHintFor(hasFilter: boolean, isSearching: boolean) {
  if (hasFilter && isSearching) {
    return "Limpe a busca e os filtros para arrastar cards.";
  }
  if (isSearching) {
    return "Limpe a busca para arrastar cards.";
  }
  return hasFilter ? "Limpe os filtros para arrastar cards." : null;
}

export function FilterMenu() {
  const filter = useBoardFilter();
  const count = activeFilterCount(filter);
  const search = useBoardSearch();
  const isSearching = search.words.length > 0;
  const isFieldOpen = search.isFieldOpen || search.text !== "";
  const dragHint = dragHintFor(count > 0, isSearching);

  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-2 max-sm:order-1 sm:ml-auto",
        isFieldOpen && "max-md:min-w-0 max-md:flex-1",
      )}
    >
      {search.status === "failed" ? (
        <SearchFailure className="hidden xl:flex" />
      ) : (
        dragHint !== null && (
          <p className="hidden text-[13px] whitespace-nowrap text-fg-muted xl:block">
            {dragHint}
          </p>
        )
      )}
      {count > 0 && (
        <Button
          variant="ghost"
          onClick={clearFilter}
          className="hidden h-8 shrink-0 px-2.5 sm:inline-flex"
        >
          Limpar filtros
        </Button>
      )}
      <BoardSearchField />
      <Popover>
        <PopoverTrigger
          aria-label={
            count === 0
              ? undefined
              : `Filtrar, ${count} ${count === 1 ? "filtro ativo" : "filtros ativos"}`
          }
          className={cn(
            "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground outline-hidden transition-colors duration-150 hover:border-border-control focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none sm:h-8 sm:px-2.5",
            count > 0 &&
              "border-accent-border bg-accent text-accent-foreground hover:border-accent-border-hover",
          )}
        >
          <ListFilter aria-hidden className="size-4" />
          Filtrar
          {count > 0 && (
            <span
              aria-hidden
              className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[13px] font-semibold text-on-color"
            >
              {count}
            </span>
          )}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label="Filtrar cards"
          className="w-[min(20rem,calc(100vw-1.5rem))] gap-0 overflow-hidden p-0"
        >
          <FilterOptions filter={filter} />
          <div className="flex justify-end border-t p-1.5">
            <Button
              variant="ghost"
              disabled={count === 0}
              onClick={clearFilter}
              className="h-11 px-3 sm:h-8"
            >
              Limpar filtros
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
