"use client";

import { Loader2, Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBoardSearch } from "@/features/boards/components/search/board-search";
import { BOARD_SEARCH_MAX_LENGTH } from "@/features/boards/lib/board-search";
import { cn } from "@/lib/utils";

export function BoardSearchField() {
  const search = useBoardSearch();
  const inputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const handledFocusRequest = useRef(search.focusRequest);
  const isSearchingDescriptions = search.status === "searching";

  useEffect(() => {
    if (handledFocusRequest.current === search.focusRequest) {
      return;
    }
    handledFocusRequest.current = search.focusRequest;
    const openButton = openRef.current;
    if (openButton !== null && openButton.getClientRects().length > 0) {
      openButton.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [search.focusRequest]);

  return (
    <>
      <Button
        ref={openRef}
        variant="outline"
        size="icon"
        aria-label="Buscar cards"
        onClick={search.openField}
        className={cn(
          "size-11 text-fg-muted sm:size-8 md:hidden",
          search.isFieldOpen && "hidden",
        )}
      >
        <Search aria-hidden className="size-4" />
      </Button>
      <label
        className={cn(
          "relative min-w-0 items-center max-md:flex-1",
          search.isFieldOpen ? "flex" : "hidden md:flex",
        )}
      >
        <span className="sr-only">Buscar cards</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 size-4 text-muted-foreground sm:left-2.5"
        />
        <Input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Buscar cards"
          maxLength={BOARD_SEARCH_MAX_LENGTH}
          value={search.text}
          onChange={(event) => {
            search.changeText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && search.isFieldOpen) {
              event.preventDefault();
              search.clear();
            }
          }}
          onBlur={() => {
            if (search.text === "") {
              search.closeField();
            }
          }}
          className="h-11 w-full border-border-control bg-card pr-11 pl-9 text-base sm:h-8 sm:pr-9 sm:pl-8 sm:text-sm md:w-48 xl:w-60 dark:bg-card [&::-webkit-search-cancel-button]:appearance-none"
        />
        {isSearchingDescriptions ? (
          <output className="absolute right-0 flex size-11 items-center justify-center text-fg-muted sm:right-0.5 sm:size-7">
            <Loader2
              aria-hidden
              className="size-4 animate-spin motion-reduce:animate-none sm:size-3.5"
            />
            <span className="sr-only">Procurando nas descrições</span>
          </output>
        ) : (
          search.text !== "" && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Limpar busca"
              onClick={search.clear}
              className="absolute right-0 size-11 text-fg-muted sm:right-0.5 sm:size-7"
            >
              <X aria-hidden className="size-4 sm:size-3.5" />
            </Button>
          )
        )}
      </label>
    </>
  );
}
