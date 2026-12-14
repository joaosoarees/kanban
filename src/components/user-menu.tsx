"use client";

import { Menu } from "@base-ui/react/menu";
import {
  Check,
  ChevronsUpDown,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/features/auth/server/actions";
import { initialsOf } from "@/lib/initials";
import { revealTheme } from "@/lib/reveal-theme";
import { runAction } from "@/lib/run-action";
import { cn } from "@/lib/utils";

const SIGN_OUT_FAILED = "Não foi possível sair. Tente de novo.";

const THEME_OPTIONS = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  { value: "system", label: "Sistema", Icon: Monitor },
] as const;

const ITEM_CLASS =
  "flex h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm outline-hidden select-none data-highlighted:bg-muted";

function revealOrigin(event: Event) {
  if (event instanceof MouseEvent && event.detail > 0) {
    return { x: event.clientX, y: event.clientY };
  }
  const item =
    event.target instanceof Element
      ? event.target.closest('[role="menuitemradio"]')
      : null;
  if (item === null) {
    return { x: window.innerWidth, y: 0 };
  }
  const rect = item.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function resolveTheme(choice: string) {
  if (choice !== "system") {
    return choice;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

type UserMenuProps = {
  name: string;
  email: string;
  trigger?: "avatar" | "row";
  side?: "bottom" | "top" | "right";
};

export function UserMenu({
  name,
  email,
  trigger = "avatar",
  side = "bottom",
}: UserMenuProps) {
  const [isPending, startTransition] = useTransition();
  const [isLeaving, setIsLeaving] = useState(false);
  const isSigningOut = isPending || isLeaving;
  const { theme = "system", resolvedTheme, setTheme } = useTheme();
  const isOnAccount = usePathname() === "/account";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Conta de ${name}`}
        className={cn(
          "group flex shrink-0 cursor-pointer items-center focus-visible:outline-hidden hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          trigger === "avatar"
            ? "size-10 justify-center rounded-full"
            : "h-12 w-full gap-2.5 rounded-lg px-2 text-left data-popup-open:bg-muted",
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-strong text-[13px] font-semibold text-accent-foreground",
            trigger === "avatar" &&
              "group-data-popup-open:ring-3 group-data-popup-open:ring-ring/30",
          )}
        >
          {initialsOf(name)}
        </span>
        {trigger === "row" && (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="truncate text-[13px]/5 text-muted-foreground">
                {email}
              </span>
            </span>
            <ChevronsUpDown
              aria-hidden
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={side}
        align={side === "top" ? "start" : "end"}
        className="w-60 p-1.5"
      >
        <div className="flex flex-col p-2">
          <span className="truncate text-sm font-medium">{name}</span>
          <span className="truncate text-[13px] text-muted-foreground">
            {email}
          </span>
        </div>
        <DropdownMenuSeparator className="-mx-1.5 my-1.5" />
        <Menu.LinkItem
          render={<Link href="/account" />}
          aria-current={isOnAccount ? "page" : undefined}
          className={cn(ITEM_CLASS, isOnAccount && "bg-muted")}
        >
          <UserRound aria-hidden className="size-4 text-fg-muted" />
          Conta
        </Menu.LinkItem>
        <DropdownMenuSeparator className="-mx-1.5 my-1.5" />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 pt-1.5 pb-1 text-[13px]/5 text-fg-muted">
            Tema
          </DropdownMenuLabel>
          <Menu.RadioGroup
            value={theme}
            onValueChange={(value: string, details) => {
              if (resolveTheme(value) === resolvedTheme) {
                setTheme(value);
                return;
              }
              revealTheme(() => {
                setTheme(value);
              }, revealOrigin(details.event));
            }}
          >
            {THEME_OPTIONS.map(({ value, label, Icon }) => (
              <Menu.RadioItem
                key={value}
                value={value}
                closeOnClick={false}
                className={ITEM_CLASS}
              >
                <Icon aria-hidden className="size-4 text-fg-muted" />
                {label}
                <Menu.RadioItemIndicator className="ml-auto flex">
                  <Check aria-hidden className="size-4 text-brand-fg" />
                </Menu.RadioItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="-mx-1.5 my-1.5" />
        <DropdownMenuItem
          closeOnClick={false}
          disabled={isSigningOut}
          onClick={() => {
            startTransition(async () => {
              const result = await runAction(signOutAction, SIGN_OUT_FAILED);
              if (result.status === "error") {
                toast.error(result.message);
                return;
              }
              setIsLeaving(true);
              window.location.replace("/sign-in");
            });
          }}
          className="h-10 cursor-pointer gap-2.5 px-2 focus:bg-muted focus:text-foreground not-data-[variant=destructive]:focus:**:text-foreground data-disabled:cursor-wait"
        >
          {isSigningOut ? (
            <Loader2
              aria-hidden
              className="animate-spin text-fg-muted motion-reduce:animate-none"
            />
          ) : (
            <LogOut aria-hidden className="text-fg-muted" />
          )}
          {isSigningOut ? "Saindo…" : "Sair"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
