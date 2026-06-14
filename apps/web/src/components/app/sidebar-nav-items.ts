import {
  LayoutGrid,
  FileText,
  Palette,
  Users,
  Trash2,
  BarChart3,
  Plug,
  type LucideIcon,
} from "lucide-react";

/**
 * Workspace sidebar sections. `to` values are literal TanStack route paths;
 * the `wsSlug` param is supplied at render time. `exact` marks the index route
 * so it isn't highlighted while a child route is active.
 */
export interface NavItem {
  label: string;
  to:
    | "/workspaces/$wsSlug"
    | "/workspaces/$wsSlug/insights"
    | "/workspaces/$wsSlug/templates"
    | "/workspaces/$wsSlug/themes"
    | "/workspaces/$wsSlug/members"
    | "/workspaces/$wsSlug/integrations"
    | "/workspaces/$wsSlug/trash";
  icon: LucideIcon;
  exact?: boolean;
  /** Only shown to admins+ of the active workspace. */
  adminOnly?: boolean;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { label: "Forms", to: "/workspaces/$wsSlug", icon: LayoutGrid, exact: true },
  { label: "Insights", to: "/workspaces/$wsSlug/insights", icon: BarChart3 },
  { label: "Templates", to: "/workspaces/$wsSlug/templates", icon: FileText },
  { label: "Themes", to: "/workspaces/$wsSlug/themes", icon: Palette },
  { label: "Members", to: "/workspaces/$wsSlug/members", icon: Users },
  { label: "Integrations", to: "/workspaces/$wsSlug/integrations", icon: Plug, adminOnly: true },
  { label: "Trash", to: "/workspaces/$wsSlug/trash", icon: Trash2 },
];
