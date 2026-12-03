import { useEffect, useState } from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import type { Scale } from '../../../../shared/protocol';

interface Props {
  open: boolean;
  scale: Scale;
  onScale(scale: Scale): void;
  onClose(): void;
}

const OPTIONS: { value: Scale; title: string; detail: string }[] = [
  { value: 'fibonacci', title: 'Story points (Fibonacci)', detail: '0, 1, 2, 3, 5, 8, 13, 21' },
  { value: 'tshirt', title: 'T-shirt sizes', detail: 'XS to XL, each with a confidence color' },
];

/** Room settings. The scale applies to everyone, so it changes on Save only. */
export function SettingsDialog({ open, scale, onScale, onClose }: Props) {
  const [choice, setChoice] = useState<Scale>(scale);
  useEffect(() => { if (open) setChoice(scale); }, [open, scale]);

  const save = () => {
    if (choice !== scale) onScale(choice);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <div aria-hidden="true" className="fixed inset-0 bg-black/60" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <DialogPanel className="w-full max-w-sm rounded-2xl border border-border-strong bg-panel p-6 text-foreground">
          <DialogTitle className="text-lg font-semibold">Settings</DialogTitle>
          <fieldset className="mt-4">
            <legend className="text-sm font-medium text-muted">Point scale</legend>
            <div className="mt-2 flex flex-col gap-2">
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                    choice === o.value ? 'border-accent' : 'border-border-strong hover:border-[#5a5a64] hover:bg-[#232329]'
                  }`}
                >
                  <input
                    type="radio"
                    name="scale"
                    value={o.value}
                    checked={choice === o.value}
                    onChange={() => setChoice(o.value)}
                    className="mt-1 accent-[#f4b6c8]"
                  />
                  <span>
                    <span className="block text-sm font-semibold">{o.title}</span>
                    <span className="block text-xs text-muted">{o.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-3 text-xs text-muted">Changing the scale starts a new round for everyone.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-11 rounded-lg border border-border-strong px-4 text-sm font-semibold transition-colors hover:border-[#5a5a64] hover:bg-[#232329]">
              Cancel
            </button>
            <button type="button" onClick={save} className="h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-[#f8cad7]">
              Save
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
