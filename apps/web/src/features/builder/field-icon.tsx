import {
  AlignLeft,
  ArrowUpDown,
  BarChart3,
  Calendar,
  ChevronDown,
  Clock,
  DollarSign,
  FolderTree,
  Gauge,
  Grid3x3,
  Hash,
  Image,
  Link,
  ListChecks,
  Mail,
  Phone,
  Quote,
  Scale,
  SlidersHorizontal,
  Star,
  ToggleLeft,
  Type,
  Upload,
  type LucideIcon,
} from "lucide-react";

/** Map a registry icon name to its lucide component. */
const ICONS: Record<string, LucideIcon> = {
  AlignLeft,
  ArrowUpDown,
  BarChart3,
  Calendar,
  ChevronDown,
  Clock,
  DollarSign,
  FolderTree,
  Gauge,
  Grid3x3,
  Hash,
  Image,
  Link,
  ListChecks,
  Mail,
  Phone,
  Quote,
  Scale,
  SlidersHorizontal,
  Star,
  ToggleLeft,
  Type,
  Upload,
};

export function FieldIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Type;
  return <Icon className={className} />;
}
