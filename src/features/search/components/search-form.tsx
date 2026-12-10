"use client";

import { Loader2, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BOARD_SEARCH_MAX_LENGTH } from "@/features/boards/lib/board-search";
import { searchHref } from "@/features/search/lib/card-search";
import { cn } from "@/lib/utils";

type SearchFormProps = {
  initialText: string;
  invalid: boolean;
};

export function SearchForm({ initialText, invalid }: SearchFormProps) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [shownInitialText, setShownInitialText] = useState(initialText);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();

  if (shownInitialText !== initialText) {
    setShownInitialText(initialText);
    setText(initialText);
  }

  useEffect(() => {
    if (initialText === "") {
      inputRef.current?.focus();
    }
  }, [initialText]);

  const clear = () => {
    setText("");
    inputRef.current?.focus();
  };

  return (
    <search>
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(event) => {
          event.preventDefault();
          const query = text.trim();
          if (query === "") {
            inputRef.current?.focus();
            return;
          }
          startTransition(() => {
            router.push(searchHref(query));
          });
        }}
      >
        <label className="relative flex items-center">
          <span className="sr-only">Buscar cards</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
          />
          <Input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar cards"
            maxLength={BOARD_SEARCH_MAX_LENGTH}
            value={text}
            aria-invalid={invalid || undefined}
            aria-describedby={hintId}
            onChange={(event) => {
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && text !== "") {
                event.preventDefault();
                clear();
              }
            }}
            className="h-11 w-full border-border-control bg-card pr-11 pl-9 text-base sm:h-10 sm:pr-10 sm:text-sm dark:bg-card [&::-webkit-search-cancel-button]:appearance-none"
          />
          {isPending ? (
            <output className="absolute right-0 flex size-11 items-center justify-center text-fg-muted sm:right-1 sm:size-8">
              <Loader2
                aria-hidden
                className="size-4 animate-spin motion-reduce:animate-none"
              />
              <span className="sr-only">Buscando cards</span>
            </output>
          ) : (
            text !== "" && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Limpar busca"
                onClick={clear}
                className="absolute right-0 size-11 text-fg-muted sm:right-1 sm:size-8"
              >
                <X aria-hidden className="size-4" />
              </Button>
            )
          )}
        </label>
        <p
          id={hintId}
          className={cn(
            "flex min-h-[38px] items-start gap-1.5 text-[13px]/[19px] sm:min-h-[19px]",
            invalid ? "text-danger-text" : "text-fg-muted",
          )}
        >
          {invalid ? (
            <>
              <span
                aria-hidden
                className="mt-[7px] size-[5px] shrink-0 rounded-full bg-destructive"
              />
              Digite de 2 a 100 caracteres para buscar.
            </>
          ) : (
            <span>
              Busca no título e na descrição dos cards.
              <span className="max-md:hidden"> Aperte Enter para buscar.</span>
              <span className="md:hidden"> Toque em Buscar no teclado.</span>
            </span>
          )}
        </p>
      </form>
    </search>
  );
}
