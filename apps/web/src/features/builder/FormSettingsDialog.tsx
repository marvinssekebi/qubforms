import * as React from "react";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import type { FormDetailDto, FormSettings } from "@qub/shared";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Toggle, SettingRow } from "@/components/ui/toggle";
import { Logo } from "@/components/brand/Logo";
import { uploadFile } from "@/lib/upload";

export function FormSettingsDialog({
  open,
  onClose,
  form,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  form: FormDetailDto;
  onSave: (patch: { settings?: Partial<FormSettings>; responseLimit?: number | null; closeAt?: string | null }) => void;
}) {
  const s = form.settings;
  const set = (patch: Partial<FormSettings>) => onSave({ settings: patch });

  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  async function onUploadLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setUploadingLogo(true);
    try {
      const result = await uploadFile(file, { kind: "form_logo", authed: true });
      set({ brandLogoUrl: result.url });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingLogo(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Form settings">
      <div className="space-y-5">
        <Section title="Progress & navigation">
          <SettingRow label="Show progress bar">
            <Toggle checked={s.showProgressBar} onChange={(v) => set({ showProgressBar: v })} />
          </SettingRow>
          {s.showProgressBar ? (
            <SettingRow label="Progress style">
              <select
                value={s.progressStyle}
                onChange={(e) => set({ progressStyle: e.target.value as FormSettings["progressStyle"] })}
                className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
              >
                <option value="proportion">Proportion (3/10)</option>
                <option value="percentage">Percentage (30%)</option>
              </select>
            </SettingRow>
          ) : null}
          <SettingRow label="Navigation arrows">
            <Toggle checked={s.navigationArrows} onChange={(v) => set({ navigationArrows: v })} />
          </SettingRow>
        </Section>

        <Section title="Branding">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas/50 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">Your logo</p>
              <p className="text-xs text-muted">Shown at the top of your published form.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {s.brandLogoUrl ? (
                <img
                  src={s.brandLogoUrl}
                  alt="Form logo"
                  className="h-8 max-w-[96px] rounded border border-line object-contain"
                />
              ) : null}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-canvas">
                <Upload className="h-4 w-4" />
                {uploadingLogo ? "Uploading…" : s.brandLogoUrl ? "Replace" : "Upload"}
                <input type="file" accept="image/*" onChange={onUploadLogo} className="hidden" />
              </label>
              {s.brandLogoUrl ? (
                <button
                  type="button"
                  onClick={() => set({ brandLogoUrl: null })}
                  aria-label="Remove logo"
                  className="inline-flex items-center gap-1 text-sm text-muted hover:text-red-600"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-canvas/50 p-3">
            <div className="flex items-center gap-2">
              <Logo className="h-6 w-6" />
              <div>
                <p className="text-sm font-medium text-ink">Show “Powered by Qub-Forms”</p>
                <p className="text-xs text-muted">A small badge on your published form.</p>
              </div>
            </div>
            <Toggle
              checked={s.showQubFormsBranding}
              onChange={(v) => set({ showQubFormsBranding: v })}
            />
          </div>
        </Section>

        <Section title="Responses">
          <SettingRow label="Multiple submissions per device" hint="Allow the same device to submit more than once.">
            <Toggle
              checked={s.allowMultipleSubmissionsPerDevice}
              onChange={(v) => set({ allowMultipleSubmissionsPerDevice: v })}
            />
          </SettingRow>
          <SettingRow label="Response limit" hint="Close automatically after N responses.">
            <Input
              type="number"
              value={form.responseLimit ?? ""}
              placeholder="∞"
              onChange={(e) =>
                onSave({ responseLimit: e.target.value === "" ? null : Number(e.target.value) })
              }
              className="h-9 w-24"
            />
          </SettingRow>
          <SettingRow label="Scheduled close" hint="Stop accepting responses at this time.">
            <Input
              type="datetime-local"
              value={toLocalInput(form.closeAt)}
              onChange={(e) => onSave({ closeAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
              className="h-9 w-56"
            />
          </SettingRow>
        </Section>

        <Section title="On completion">
          <SettingRow label="Redirect URL" hint="Send respondents here after finishing.">
            <Input
              value={s.redirectUrl ?? ""}
              placeholder="https://"
              onChange={(e) => set({ redirectUrl: e.target.value || null })}
              className="h-9 w-56"
            />
          </SettingRow>
          <SettingRow label="Language">
            <Input
              value={s.language}
              onChange={(e) => set({ language: e.target.value })}
              className="h-9 w-20"
            />
          </SettingRow>
        </Section>

        <Section title="Email digest">
          <SettingRow label="This form's digest" hint="Inherit the workspace digest, send its own, or exclude it.">
            <select
              value={s.digestCadence}
              onChange={(e) => set({ digestCadence: e.target.value as FormSettings["digestCadence"] })}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-sm"
            >
              <option value="inherit">Inherit workspace</option>
              <option value="off">Exclude</option>
              <option value="daily">Daily (own)</option>
              <option value="weekly">Weekly (own)</option>
              <option value="monthly">Monthly (own)</option>
            </select>
          </SettingRow>
        </Section>
      </div>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>
      <div className="divide-y divide-line">{children}</div>
    </div>
  );
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
