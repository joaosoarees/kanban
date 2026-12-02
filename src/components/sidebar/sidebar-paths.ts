import { usePathname } from "next/navigation";

export function sidebarPaths(slug: string) {
  const root = `/w/${slug}`;
  return {
    root,
    boards: `${root}/b`,
    board: (boardId: string) => `${root}/b/${boardId}`,
    settings: `${root}/settings`,
    members: `${root}/settings/members`,
  };
}

export function useIsCurrentPath() {
  const pathname = usePathname().toLowerCase();
  return (href: string, { nested = false } = {}) => {
    const target = href.toLowerCase();
    return pathname === target || (nested && pathname.startsWith(`${target}/`));
  };
}
