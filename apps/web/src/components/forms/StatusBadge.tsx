import type { FormStatus } from "@qub/shared";

const STYLES: Record<FormStatus, string> = {
  draft: "bg-brand-soft text-brand",
  published: "bg-success-soft text-success",
  closed: "bg-line text-muted",
};

const LABELS: Record<FormStatus, string> = {
  draft: "Draft",
  published: "Live",
  closed: "Closed",
};

export function StatusBadge({ status }: { status: FormStatus }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {LABELS[status]}
    </span>
  );
}
