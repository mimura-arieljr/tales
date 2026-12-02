import { Toaster } from "react-hot-toast";
import { MotionConfig } from "motion/react";
import { Index } from "../components/Index";

export const Home = () => (
    <MotionConfig reducedMotion="user">
        <div className="min-h-screen">

            <Index />

            <Toaster position="bottom-right" />

        </div>
    </MotionConfig>
);