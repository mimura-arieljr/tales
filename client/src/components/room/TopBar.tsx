import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import Toast from 'react-hot-toast';

interface Props {
  roomId: string;
  inviteUrl: string;
  name: string;
  revealed: boolean;
  onRename(name: string): void;
  onNewRound(): void;
  onReveal(): void;
  onOpenSettings(): void;
}

const CONFIRM_MS = 4000;
const COPIED_MS = 2000;
const btn = 'h-11 rounded-lg px-4 text-sm font-semibold';

export function TopBar({ roomId, inviteUrl, name, revealed, onRename, onNewRound, onReveal, onOpenSettings }: Props) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  const nameField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(t);
  }, [copied]);

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirming]);

  useEffect(() => { if (editing) nameField.current?.select(); }, [editing]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch {
      Toast.error(`Couldn't copy. Share this link: ${inviteUrl}`);
    }
  };

  const saveName = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== name) onRename(next);
    else setDraft(name);
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-8">
      <div className="flex items-center gap-4">
        <span className="text-xl font-bold">Tales</span>
        <button
          type="button"
          onClick={copy}
          className="flex h-11 items-center gap-2.5 rounded-lg border border-border-strong px-3.5 text-sm"
        >
          <span className="font-semibold tracking-wide text-accent">{roomId}</span>
          <span aria-live="polite" className="text-muted">{copied ? 'Copied' : 'Copy invite link'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {editing ? (
          <input
            ref={nameField}
            aria-label="Your name"
            maxLength={30}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveName();
              if (e.key === 'Escape') { setDraft(name); setEditing(false); }
            }}
            className="h-11 w-36 rounded-full border border-accent bg-panel px-4 text-sm focus:outline-none"
          />
        ) : (
          <button
            type="button"
            aria-label={`Change your name, ${name}`}
            onClick={() => { setDraft(name); setEditing(true); }}
            className="flex h-11 max-w-40 items-center gap-2 rounded-full border border-border bg-panel px-4 text-sm"
          >
            <span className="truncate font-medium">{name}</span>
            <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.5} />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (confirming) { setConfirming(false); onNewRound(); } else setConfirming(true);
          }}
          className={`${btn} border ${confirming ? 'border-accent text-accent' : 'border-border-strong'}`}
        >
          {confirming ? 'Confirm new round' : 'New round'}
        </button>
        <button
          type="button"
          onClick={onReveal}
          disabled={revealed}
          className={`${btn} bg-accent text-on-accent disabled:cursor-not-allowed disabled:opacity-50`}
        >
          Reveal votes
        </button>
        <button type="button" onClick={onOpenSettings} className={`${btn} bg-panel`}>
          Settings
        </button>
      </div>
    </header>
  );
}
