import * as React from "react";
import { Upload, X } from "lucide-react";
import type { UploadKind } from "@qub/shared";
import { uploadFile } from "@/lib/upload";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

/**
 * The one image-picker used everywhere in the builder: a file upload that runs
 * through the real uploads pipeline, with an optional "paste a URL" escape hatch
 * and an optional thumbnail. Replaces the hand-rolled copies that lived in the
 * theme editor, form settings, and account pages.
 */
export function ImageUploadInput({
  value,
  onChange,
  kind = "field_attachment",
  preview = false,
  allowUrl = false,
  compact = false,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  /** Bookkeeping label sent to the API; defaults to a generic field attachment. */
  kind?: UploadKind;
  /** Show a small thumbnail of the current image. */
  preview?: boolean;
  /** Offer a "…or paste an image URL" text input under the button. */
  allowUrl?: boolean;
  /** Tighter sizing for dense rows (e.g. per-choice in a list). */
  compact?: boolean;
}) {
  const [uploading, setUploading] = React.useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const result = await uploadFile(file, { kind, authed: true });
      onChange(result.url);
    } catch (e) {
      // Preserve the existing image on failure (don't clear), so a failed
      // "Replace" leaves the old image intact. Surface the reason via toast.
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  const btnSize = compact ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm";

  return (
    <div className={compact ? "space-y-1" : "space-y-1.5"}>
      <div className="flex items-center gap-2">
        {preview && value ? (
          <img
            src={value}
            alt=""
            className={
              compact
                ? "h-8 w-8 rounded border border-line object-cover"
                : "h-8 max-w-[96px] rounded border border-line object-contain"
            }
          />
        ) : null}
        <label
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line ${btnSize} hover:bg-canvas`}
        >
          <Upload className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
          {uploading ? "Uploading…" : value ? "Replace" : "Upload"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove image"
            className="inline-flex items-center gap-1 text-sm text-muted hover:text-red-600"
          >
            <X className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
          </button>
        ) : null}
      </div>
      {allowUrl ? (
        // Commit on blur, not per keystroke, so callers that persist on change
        // (e.g. a mutation) don't fire once per character. `key` remounts the
        // uncontrolled input when an upload changes `value` out from under it.
        <Input
          key={value ?? ""}
          defaultValue={value ?? ""}
          onBlur={(e) => {
            const next = e.target.value.trim() || null;
            if (next !== value) onChange(next);
          }}
          placeholder="…or paste an image URL"
          className="h-8 text-xs"
        />
      ) : null}
    </div>
  );
}
