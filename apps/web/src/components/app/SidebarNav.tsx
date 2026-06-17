import { Link } from "@tanstack/react-router";
import { ROLE_RANK, type MemberRole } from "@qub/shared";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-nav-items";

/**
 * The workspace nav list, shared by the desktop sidebar and the mobile drawer.
 * `role` filters out admin-only items; `onNavigate` lets the drawer close
 * itself when a link is followed.
 */
export function SidebarNav({
  wsSlug,
  role,
  onNavigate,
}: {
  wsSlug: string;
  role: MemberRole;
  onNavigate?: () => void;
}) {
  const items = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.adminOnly || ROLE_RANK[role] >= ROLE_RANK.admin,
  );
  return (
    <nav className="flex flex-col gap-1.5" aria-label="Workspace">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          params={{ wsSlug }}
          activeOptions={{ exact: item.exact ?? false }}
          onClick={onNavigate}
          data-testid={`nav-${item.label.toLowerCase()}`}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
          activeProps={{ className: "bg-surface text-ink shadow-sm" }}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
