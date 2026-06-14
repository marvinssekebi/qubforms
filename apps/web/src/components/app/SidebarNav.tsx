import { Link } from "@tanstack/react-router";
import { SIDEBAR_NAV_ITEMS } from "./sidebar-nav-items";

/**
 * The workspace nav list, shared by the desktop sidebar and the mobile drawer.
 * `onNavigate` lets the drawer close itself when a link is followed.
 */
export function SidebarNav({
  wsSlug,
  onNavigate,
}: {
  wsSlug: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Workspace">
      {SIDEBAR_NAV_ITEMS.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          params={{ wsSlug }}
          activeOptions={{ exact: item.exact ?? false }}
          onClick={onNavigate}
          data-testid={`nav-${item.label.toLowerCase()}`}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-brand-50 hover:text-ink"
          activeProps={{ className: "bg-brand-50 text-brand-700" }}
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
