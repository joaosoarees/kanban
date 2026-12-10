"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BOARD_SEARCH_MAX_LENGTH } from "@/features/boards/lib/board-search";
import { SEARCH_PATH, searchHref } from "@/features/search/lib/card-search";
import { cn } from "@/lib/utils";

export function HeaderSearch() {
  const pathname = usePathname();
  const router = useRouter();
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else if (returnFocusRef.current) {
      returnFocusRef.current = false;
      openRef.current?.focus();
    }
  }, [isOpen]);

  if (pathname === SEARCH_PATH) {
    return null;
  }

  const close = (returnFocus: boolean) => {
    returnFocusRef.current = returnFocus;
    setText("");
    setIsOpen(false);
  };

  return (
    <>
      <Button
        ref={openRef}
        variant="ghost"
        size="icon"
        aria-label="Buscar cards"
        onClick={() => {
          setIsOpen(true);
        }}
        className={cn("size-11 text-fg-muted md:hidden", isOpen && "hidden")}
      >
        <Search aria-hidden className="size-5" />
      </Button>
      <search
        data-search-open={isOpen ? "" : undefined}
        className={cn(
          "min-w-0 max-md:flex-1",
          isOpen ? "flex" : "hidden md:flex",
        )}
      >
        <form
          className="flex w-full md:w-60"
          onSubmit={(event) => {
            event.preventDefault();
            const query = text.trim();
            if (query === "") {
              return;
            }
            router.push(searchHref(query));
            close(false);
          }}
        >
          <label className="relative flex w-full items-center">
            <span className="sr-only">Buscar cards</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground md:left-2.5"
            />
            <Input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              placeholder="Buscar cards"
              maxLength={BOARD_SEARCH_MAX_LENGTH}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape") {
                  return;
                }
                if (isOpen) {
                  event.preventDefault();
                  close(true);
                } else if (text !== "") {
                  event.preventDefault();
                  setText("");
                }
              }}
              onBlur={(event) => {
                const staysInForm = event.currentTarget.form?.contains(
                  event.relatedTarget,
                );
                if (isOpen && text === "" && staysInForm !== true) {
                  close(false);
                }
              }}
              className="h-11 w-full border-border-control bg-card pr-11 pl-9 text-base md:h-8 md:pr-8 md:pl-8 md:text-sm dark:bg-card [&::-webkit-search-cancel-button]:appearance-none"
            />
            {(isOpen || text !== "") && (
              <Button
                variant="ghost"
                size="icon"
                aria-label={isOpen ? "Fechar a busca" : "Limpar busca"}
                onClick={() => {
                  if (isOpen) {
                    close(true);
                    return;
                  }
                  setText("");
                  inputRef.current?.focus();
                }}
                className="absolute right-0 size-11 text-fg-muted md:right-0.5 md:size-7"
              >
                <X aria-hidden className="size-4 md:size-3.5" />
              </Button>
            )}
          </label>
        </form>
      </search>
    </>
  );
}
