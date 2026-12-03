import { useState, useEffect, useRef } from 'react';
import { CircleAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { Room } from './Room';
import Footer from './Footer';
import Toast from 'react-hot-toast';
import { loadConfig } from '../lib/config';
import { useRoom } from '../hooks/useRoom';
import { codeFromInput, isRoomCode } from '../lib/roomCode';

const NAME_KEY = 'tales:name';
const newRoomCode = () => Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');

const savedName = () => {
    try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
};
const roomFromUrl = () => {
    const id = new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() ?? '';
    return isRoomCode(id) ? id : '';
};

export const Index = () => {
    const [roomId, setRoomId] = useState(roomFromUrl);
    const [code, setCode] = useState('');
    const [joined, setJoined] = useState(() => roomFromUrl() !== '');
    const [name, setName] = useState(savedName);
    const [wsUrl, setWsUrl] = useState<string | null>(null);
    const room = useRoom(wsUrl);
    const started = useRef(false);

    const toasterProps = {
        style: {
            background: 'var(--panel)',
            color: 'var(--foreground)',
            fontFamily: 'Inter, sans-serif',
        },
        icon: <CircleAlert strokeWidth={1} className="text-red-500" />
    };

    useEffect(() => {
        loadConfig()
            .then((c) => setWsUrl(c.wsUrl))
            .catch(() => Toast.error("Can't reach the Tales server. Try refreshing.", { ...toasterProps }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // An invite link opens the room directly.
    useEffect(() => {
        if (started.current || !joined) return;
        started.current = true;
        if (name) room.setName(name);
        room.join(roomId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const joinRoom = (raw = roomId) => {
        const id = raw.trim().toUpperCase();
        if (!isRoomCode(id)) {
            Toast.error('Room codes are 4 to 6 letters or numbers.', { ...toasterProps });
            return;
        }
        started.current = true;
        setRoomId(id);
        if (name) room.setName(name);
        room.join(id);
        window.history.replaceState(null, '', `?room=${encodeURIComponent(id)}`);
        setJoined(true);
    };

    const exitRoom = () => {
        room.leave();
        setJoined(false);
        setRoomId('');
        setCode('');
        window.history.replaceState(null, '', window.location.pathname);
    };

    const changeName = (next: string) => {
        setName(next);
        try { localStorage.setItem(NAME_KEY, next); } catch { /* private mode: keep it for this tab only */ }
        room.setName(next);
    };

    if (joined) return <Room roomId={roomId} name={name} room={room} onName={changeName} onExit={exitRoom} />;

    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground">
            <main className="flex flex-1 items-center justify-center px-6">
                <motion.div
                    className="flex w-full max-w-[360px] flex-col items-center"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                >
                    <h1 className="text-[64px] font-extrabold leading-none tracking-[-0.03em]">Tales</h1>
                    <p className="mt-3 text-[17px] text-muted">Agile Planning.</p>

                    <button
                        type="button"
                        onClick={() => joinRoom(newRoomCode())}
                        className="mt-10 h-[52px] w-full rounded-full bg-accent text-base font-semibold text-on-accent transition-colors hover:bg-[#f8cad7]"
                    >
                        Create a room
                    </button>

                    <div className="my-5 flex w-full items-center gap-3 text-[13px] text-muted">
                        <span aria-hidden="true" className="h-px flex-1 bg-border" />
                        or join a room
                        <span aria-hidden="true" className="h-px flex-1 bg-border" />
                    </div>

                    <form
                        onSubmit={(e) => { e.preventDefault(); joinRoom(code); }}
                        className="flex h-14 w-full items-center rounded-full border border-border-strong bg-panel pl-5 pr-1.5 focus-within:border-accent"
                    >
                        <input
                            aria-label="Room code"
                            placeholder="Room code"
                            autoComplete="off"
                            spellCheck={false}
                            value={code}
                            onChange={(e) => setCode(codeFromInput(e.target.value))}
                            className="min-w-0 flex-1 bg-transparent text-base font-semibold uppercase tracking-[0.2em] text-foreground placeholder:text-[#8a8a94] focus:outline-none"
                        />
                        <button type="submit" className="h-11 rounded-full bg-foreground px-5 text-base font-semibold text-background transition-colors hover:bg-white">
                            Join
                        </button>
                    </form>
                </motion.div>
            </main>
            <Footer />
        </div>
    );
};

export default Index;
