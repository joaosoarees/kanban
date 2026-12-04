"use client";

import type { ReactNode } from "react";
import { useOverflows } from "@/features/account/hooks/use-overflows";

export function ScrollRegion({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const { frameRef, contentRef, overflows } = useOverflows();

  return (
    <div
      ref={frameRef}
      role="region"
      aria-label={label}
      tabIndex={overflows ? 0 : undefined}
      className="mt-4 -mr-2 max-h-[min(404px,45svh)] overflow-y-auto rounded-md pr-2 outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div ref={contentRef} className="flex flex-col gap-4">
        {children}
      </div>
    </div>
  );
}
