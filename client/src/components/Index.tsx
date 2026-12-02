import Dropdown from './dropdown';
import Threads from './animation/Threads';
import { useState, useEffect, useRef } from 'react';
import GradientText from './animation/GradientText'
import { Coffee, View, RotateCcw, UserRoundCheck, CircleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { RoundTable } from './RoundTable';
import Toast from 'react-hot-toast';
import Footer from "./Footer"
import { STORY_POINTS, TSHIRT_SIZES, COFFEE, type Selection } from '../../../shared/protocol';
import { loadConfig } from '../lib/config';
import { useRoom } from '../hooks/useRoom';

const NAME_COMMIT_MS = 600;

export const Index = () => {
    const [roomId, setRoomId] = useState('');
    const [joined, setJoined] = useState(false);
    const [userId, setUserId] = useState('');
    const [estimateType, setEstimateType] = useState<'story' | 'tshirt'>('story');
    const [selection, setSelection] = useState<Selection | ''>('');
    const [wsUrl, setWsUrl] = useState<string | null>(null);
    const room = useRoom(wsUrl);
    const nameTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const toasterProps = {
        style: {
            background: 'hsl(var(--border))',
            color: '#f2f0ef',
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

    useEffect(() => () => clearTimeout(nameTimer.current), []);

    const storyOptions = [...STORY_POINTS];
    const tshirtOptions = [...TSHIRT_SIZES];

    const joinRoom = () => {
        const id = roomId.trim();
        if (id.length < 6 || id.length > 32) {
            Toast.error('Please enter a valid room ID', { ...toasterProps });
            return;
        }
        setRoomId(id);
        room.join(id);
        setJoined(true);
    };

    const generateRoomId = () => {
        const id = Math.random().toString(36).slice(2, 8).toUpperCase();
        setRoomId(id);
    };

    // Seat the person once they stop typing, press Enter, or leave the field.
    const commitName = (name: string) => {
        clearTimeout(nameTimer.current);
        const trimmed = name.trim();
        if (trimmed) room.setName(trimmed);
    };

    const onNameChange = (name: string) => {
        setUserId(name);
        clearTimeout(nameTimer.current);
        nameTimer.current = setTimeout(() => commitName(name), NAME_COMMIT_MS);
    };

    const submitPoints = (newSelection?: Selection) => {
        if (!userId.trim()) {
            Toast.error('Please enter your name', { ...toasterProps });
            return;
        }
        const finalSelection = newSelection ?? selection;
        if (finalSelection === '' || finalSelection === undefined) {
            Toast.error('Please choose an estimate', { ...toasterProps });
            return;
        }
        commitName(userId);
        if (!room.vote(userId.trim(), finalSelection)) {
            Toast.error('Reconnecting...', { ...toasterProps });
            return;
        }
        setSelection('');
    };

    const revealPoints = () => {
        if (!room.reveal()) Toast.error('Reconnecting...', { ...toasterProps });
    };

    const resetEntries = () => {
        if (!room.reset()) Toast.error('Reconnecting...', { ...toasterProps });
    };

    return (
        <div className="relative flex items-center justify-center min-h-screen bg-background text-primary px-3 py-6">
            <AnimatePresence mode="wait">
            {!joined && (
                <motion.div
                    key="landing"
                    className="contents"
                    exit={{ opacity: 0, transition: { duration: 0.3 } }}
                >
                    <motion.div className="absolute inset-0 z-[2]" exit={{ opacity: 0 }}>
                        <Threads amplitude={1} distance={0} enableMouseInteraction={true} />
                    </motion.div>

                    <motion.div className="text-primary text-center z-[3]" exit={{ opacity: 0, y: -12 }}>
                        <h1 className="text-[30px] md:text-[46px] font-inter font-bold mb-4">
                            Estimate Smarter, Plan Better,{' '}
                            <GradientText
                                colors={["#40ffaa", "#4079ff", "#40ffaa", "#4079ff", "#40ffaa"]}
                                animationSpeed={3}
                                showBorder={false}
                                className="custom-class"
                            >
                                <span className='text-primary text-[30px] md:text-[46px] font-inter font-bold'>with</span> Tales!
                            </GradientText>
                        </h1>

                        <div className="flex justify-center space-x-4 mt-8">
                            <motion.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                onClick={generateRoomId}
                                className="bg-transparent border border-primary text-primary text-xs md:text-sm font-inter font-thin px-3 md:px-6 py-2 rounded-full"
                            >
                                Generate Room ID
                            </motion.button>

                            <input
                                type="text"
                                className="border bg-primary text-background pl-5 py-2 rounded-full text-xs md:text-sm px-3 md:px-6 font-inter font-thin caret-accent"
                                placeholder="Enter Room ID"
                                value={roomId}
                                onChange={(e) => setRoomId(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && roomId.trim() !== '') {
                                        joinRoom();
                                    }
                                }}
                            />
                        </div>
                    </motion.div>
                </motion.div>
            )}

            {joined && (
                <motion.div
                    key="room"
                    className="z-[3] w-full max-w-2xl flex flex-col items-center"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                >
                    <h1 className="text-2xl font-inter font-bold mb-1 text-center">Tales</h1>
                    <h2 className="text-md font-inter font-thin mb-2 text-center">You are in room: <span className="text-accent">{roomId}</span></h2>

                    <RoundTable snapshot={room.snapshot} me={userId.trim() || undefined} />

                    <div className="w-full max-w-md bg-primary rounded-2xl shadow-lg p-6 text-black mt-2">
                        <div className="mb-4">
                            <input
                                type="text"
                                className="mb-3 w-full border-b-2 border-secondary px-1 py-2 font-inter outline-none focus:outline-none focus:border-b-2 focus:border-secondary active:border-secondary caret-accent"
                                placeholder="Name"
                                value={userId}
                                onChange={(e) => onNameChange(e.target.value)}
                                onBlur={() => commitName(userId)}
                                onKeyDown={(e) => { if (e.key === 'Enter') commitName(userId); }}
                            />

                            <div className="flex gap-3 mb-3">
                                <div className="w-1/2 font-inter font-thin">
                                    <Dropdown
                                        label="Estimate Type"
                                        options={['Story Points', 'T-Shirt Size']}
                                        selected={estimateType === 'story' ? 'Story Points' : 'T-Shirt Size'}
                                        onSelect={(val) => setEstimateType(val === 'Story Points' ? 'story' : 'tshirt')}
                                    />
                                </div>
                                <div className="flex-1 font-inter font-thin">
                                    <Dropdown
                                        label="Estimate"
                                        options={estimateType === 'story' ? storyOptions.map(String) : tshirtOptions}
                                        selected={selection === '' ? '' : String(selection)}
                                        onSelect={(val) => setSelection(val)}
                                    />
                                </div>
                                <motion.button
                                    type="button"
                                    aria-label="Coffee break"
                                    whileTap={{ scale: 0.9 }}
                                    whileHover={{ scale: 1.08 }}
                                    onClick={() => submitPoints(COFFEE)}
                                >
                                    <Coffee strokeWidth={1} className="inline mr-1 border border-secondary p-1 rounded" />
                                </motion.button>
                            </div>

                            <motion.button
                                whileTap={{ scale: 0.97 }}
                                className="w-full px-3 py-2 rounded font-inter font-light text-black border border-secondary hover:border-accent-themed hover:text-accent-themed transition-colors"
                                onClick={() => submitPoints()}
                            >
                                <UserRoundCheck strokeWidth={1} className="inline mr-2 h-4 w-4 mb-1" />
                                Submit
                            </motion.button>
                        </div>

                        <div className="mt-0.5 flex justify-end gap-3">
                            <motion.button
                                aria-label="Reveal votes"
                                title="Reveal votes"
                                onClick={revealPoints}
                                whileTap={{ scale: 0.9 }}
                                whileHover={{ scale: 1.2 }}
                            >
                                <View strokeWidth={1} className="inline h-5 w-5" />
                            </motion.button>
                            <motion.button
                                aria-label="Reset round"
                                title="Reset round"
                                onClick={resetEntries}
                                whileTap={{ scale: 0.9 }}
                                whileHover={{ rotate: -90 }}
                            >
                                <RotateCcw strokeWidth={1} className="inline h-5 w-5" />
                            </motion.button>
                        </div>

                        <Footer />
                    </div>
                </motion.div>
            )}
            </AnimatePresence>
        </div>
    );
};

export default Index;
