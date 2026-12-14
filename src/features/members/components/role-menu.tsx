"use client";

import { ChevronDown, Crown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/features/workspaces/components/role-badge";
import type { Role } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";

export type AssignableRole = Exclude<Role, "OWNER">;

export function isAssignableRole(role: unknown): role is AssignableRole {
  return role === "ADMIN" || role === "MEMBER";
}

const ROLE_OPTIONS: { role: AssignableRole; description: string }[] = [
  {
    role: "ADMIN",
    description: "Convida e remove membros e renomeia o workspace.",
  },
  { role: "MEMBER", description: "Usa os quadros do workspace." },
];

type RoleMenuProps = {
  id?: string;
  label: string;
  value: AssignableRole;
  onChange: (role: AssignableRole) => void;
  onTransfer?: () => void;
  className?: string;
};

export function RoleMenu({
  id,
  label,
  value,
  onChange,
  onTransfer,
  className,
}: RoleMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        id={id}
        aria-label={`${label}: ${ROLE_LABELS[value]}`}
        className={cn(
          "inline-flex h-9 w-28 cursor-pointer items-center justify-between gap-2 rounded-lg border bg-card pr-2.5 pl-3 text-[13px] font-medium focus-visible:outline-hidden hover:bg-canvas focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-popup-open:bg-muted",
          className,
        )}
      >
        {ROLE_LABELS[value]}
        <ChevronDown aria-hidden className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            if (isAssignableRole(next)) {
              onChange(next);
            }
          }}
        >
          {ROLE_OPTIONS.map(({ role, description }) => (
            <DropdownMenuRadioItem
              key={role}
              value={role}
              closeOnClick
              className="cursor-pointer items-start rounded-md py-2 pr-8 pl-2"
            >
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{ROLE_LABELS[role]}</span>
                <span className="text-[13px]/snug text-muted-foreground">
                  {description}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {onTransfer !== undefined && (
          <>
            <DropdownMenuSeparator className="-mx-1.5 my-1.5" />
            <DropdownMenuItem
              onClick={onTransfer}
              className="cursor-pointer items-start gap-2 rounded-md py-2 pr-8 pl-2"
            >
              <Crown aria-hidden className="mt-0.5 size-4" />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">Tornar dono…</span>
                <span className="text-[13px]/snug text-muted-foreground">
                  Passa a posse para esta pessoa. Você vira admin.
                </span>
              </span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
