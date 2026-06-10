import type { FormStatus } from "@qub/shared";

const STYLES: Record<FormStatus, string> = {
  draft: "bg-stone-100 text-stone-600",
  published: "bg-green-100 text-green-700",
  closed: "bg-red-100 text-red-700",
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
