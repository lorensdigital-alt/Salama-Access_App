import { Accessibility, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { useAccessibilitySettings, type TextScale } from "../../contexts/AccessibilitySettingsContext";

const scales: TextScale[] = [100, 125, 150, 175];

interface ToggleProps {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function SettingToggle({ id, label, hint, checked, onChange }: ToggleProps) {
  return (
    <div className="flex min-h-16 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-[#0f766e]"
      />
      <div>
        <label htmlFor={id} className="block cursor-pointer text-sm font-bold text-slate-950">
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-5 text-slate-600">{hint}</p>
      </div>
    </div>
  );
}

export function AccessibilitySettingsButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const { settings, update, reset } = useAccessibilitySettings();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open accessibility and display settings"
        aria-expanded={open}
        data-testid="accessibility-settings-button"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123f8f]"
      >
        <Accessibility className="h-5 w-5 text-teal-800" aria-hidden="true" />
        {compact ? null : <span>Display</span>}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Accessibility and display"
        description="These preferences are saved on this device and apply across Salama Access pages."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={reset} icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}>
              Reset
            </Button>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <label htmlFor="accessibility-text-scale" className="text-sm font-bold text-slate-950">
              Text size
            </label>
            <p className="mt-1 text-xs text-slate-600">Scales interface text from 100% to 175%.</p>
            <select
              id="accessibility-text-scale"
              value={settings.textScale}
              onChange={(event) => update({ textScale: Number(event.target.value) as TextScale })}
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-[#123f8f]"
            >
              {scales.map((scale) => (
                <option key={scale} value={scale}>
                  {scale}%
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <SettingToggle
              id="accessibility-high-contrast"
              label="High contrast"
              hint="Strong borders and darker text for low-vision use."
              checked={settings.highContrast}
              onChange={(highContrast) => update({ highContrast })}
            />
            <SettingToggle
              id="accessibility-large-targets"
              label="Larger touch targets"
              hint="Makes buttons and links at least 48 pixels tall."
              checked={settings.largeTargets}
              onChange={(largeTargets) => update({ largeTargets })}
            />
            <SettingToggle
              id="accessibility-reduce-motion"
              label="Reduce motion"
              hint="Stops pulsing indicators and page transitions."
              checked={settings.reduceMotion}
              onChange={(reduceMotion) => update({ reduceMotion })}
            />
          </div>

          <p className="rounded-xl bg-teal-50 p-3 text-xs leading-5 text-teal-950">
            Emergency alerts remain audible and visual. If you use a screen reader, live announcements are provided by the
            notification system and are independent of these display settings.
          </p>
        </div>
      </Modal>
    </>
  );
}
