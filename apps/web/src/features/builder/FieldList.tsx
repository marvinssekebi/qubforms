import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus } from "lucide-react";
import { FIELD_REGISTRY, type EndingScreenDto, type FieldDto } from "@qub/shared";
import { cn } from "@/lib/cn";
import { FieldIcon } from "./field-icon";

export type Selection =
  | { kind: "welcome" }
  | { kind: "field"; id: string }
  | { kind: "ending"; id: string };

export function FieldList({
  fields,
  endings,
  selection,
  hasWelcome,
  onSelect,
  onAdd,
  onAddEnding,
  onReorder,
}: {
  fields: FieldDto[];
  endings: EndingScreenDto[];
  selection: Selection;
  hasWelcome: boolean;
  onSelect: (sel: Selection) => void;
  onAdd: () => void;
  onAddEnding: () => void;
  onReorder: (fieldId: string, afterFieldId: string | null) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = fields.findIndex((f) => f.id === active.id);
    const newIndex = fields.findIndex((f) => f.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(fields, oldIndex, newIndex);
    const pos = reordered.findIndex((f) => f.id === active.id);
    const afterFieldId = pos > 0 ? reordered[pos - 1]!.id : null;
    onReorder(String(active.id), afterFieldId);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-3 py-2">
        <button
          type="button"
          onClick={() => onSelect({ kind: "welcome" })}
          className={cn(
            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
            selection.kind === "welcome" ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-canvas",
          )}
        >
          <span className="text-xs">👋</span>
          Welcome screen {hasWelcome ? "" : "(off)"}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
            <ol className="space-y-1">
              {fields.map((field, i) => (
                <SortableFieldItem
                  key={field.id}
                  field={field}
                  index={i}
                  selected={selection.kind === "field" && selection.id === field.id}
                  onSelect={() => onSelect({ kind: "field", id: field.id })}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>

        <button
          type="button"
          onClick={onAdd}
          className="mt-2 flex w-full items-center gap-2 rounded-md border border-dashed border-line px-2 py-2 text-sm text-muted hover:border-brand hover:text-brand"
        >
          <Plus className="h-4 w-4" /> Add content
        </button>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between px-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">Endings</span>
            <button
              type="button"
              onClick={onAddEnding}
              aria-label="Add ending"
              className="text-muted hover:text-brand"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <ol className="space-y-1">
            {endings.map((ending, i) => (
              <li key={ending.id}>
                <button
                  type="button"
                  onClick={() => onSelect({ kind: "ending", id: ending.id })}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm",
                    selection.kind === "ending" && selection.id === ending.id
                      ? "bg-brand-50 text-brand-700"
                      : "text-ink hover:bg-canvas",
                  )}
                >
                  <span className="text-xs">🏁</span>
                  <span className="truncate">{ending.title || `Ending ${i + 1}`}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function SortableFieldItem({
  field,
  index,
  selected,
  onSelect,
}: {
  field: FieldDto;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
  });
  const meta = FIELD_REGISTRY[field.type];
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-1.5 rounded-md pr-2",
        selected ? "bg-brand-50" : "hover:bg-canvas",
        isDragging && "opacity-60",
      )}
    >
      <button
        type="button"
        className="cursor-grab px-1 py-2 text-muted/50 hover:text-muted"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-canvas text-[10px] font-semibold text-muted">
          {index + 1}
        </span>
        <FieldIcon name={meta.icon} className="h-4 w-4 shrink-0 text-muted" />
        <span className={cn("truncate text-sm", selected ? "text-brand-700" : "text-ink")}>
          {field.title || meta.label}
        </span>
      </button>
    </li>
  );
}
