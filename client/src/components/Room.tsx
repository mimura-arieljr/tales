import { useState } from 'react';
import Toast from 'react-hot-toast';
import { scaleCards, type Selection } from '../../../shared/protocol';
import type { useRoom } from '../hooks/useRoom';
import { RoundTable } from './RoundTable';
import Footer from './Footer';
import { Hand } from './room/Hand';
import { NamePrompt } from './room/NamePrompt';
import { NowEstimating } from './room/NowEstimating';
import { RoundActions } from './room/RoundActions';
import { RoundLine } from './room/RoundLine';
import { SettingsDialog } from './room/SettingsDialog';
import { TopBar } from './room/TopBar';

interface Props {
  roomId: string;
  name: string;
  room: ReturnType<typeof useRoom>;
  onName(name: string): void;
  onExit(): void;
}

const sent = (ok: boolean) => { if (!ok) Toast.error('Reconnecting...'); return ok; };

function inviteUrl(roomId: string): string {
  return `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
}

/** The room screen: top bar, ticket, table, round line and hand. */
export function Room({ roomId, name, room, onName, onExit }: Props) {
  const [settings, setSettings] = useState(false);
  const { snapshot } = room;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        roomId={roomId}
        inviteUrl={inviteUrl(roomId)}
        name={name || 'Guest'}
        onRename={onName}
        onOpenSettings={() => setSettings(true)}
        onExit={onExit}
      />

      <main className="flex flex-col items-center gap-4 px-4">
        <NowEstimating
          roundStartedAt={snapshot.roundStartedAt}
          revealedAt={snapshot.revealedAt}
          ticket={snapshot.ticket}
          onSetTicket={(url) => sent(room.setTicket(url))}
        />
        <div className="mt-5 w-full max-w-[480px]">
          <RoundTable snapshot={snapshot} me={name || undefined} />
        </div>
        <RoundLine snapshot={snapshot} me={name} onAccept={(v) => sent(room.accept(v))} />
        <Hand
          cards={scaleCards(snapshot.scale)}
          selected={snapshot.users[name]}
          locked={snapshot.revealed || !name}
          onVote={(v: Selection) => sent(room.vote(name, v))}
        />
        <RoundActions
          revealed={snapshot.revealed}
          onNewRound={() => sent(room.reset())}
          onReveal={() => sent(room.reveal())}
        />
      </main>

      <div className="mt-auto">
        <Footer />
      </div>

      <SettingsDialog
        open={settings}
        scale={snapshot.scale}
        onScale={(s) => sent(room.setScale(s))}
        onClose={() => setSettings(false)}
      />
      {!name && <NamePrompt onSubmit={onName} />}
    </div>
  );
}
