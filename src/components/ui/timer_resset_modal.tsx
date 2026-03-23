import React, { useEffect, useState } from 'react';
import { TimerRessetModalProps } from '../../domain/types';

const TimerRessetModal: React.FC<TimerRessetModalProps> = ({ isOpen, onClose, resetSession, extendSession, extensionCount }) => {
    const [submitted, setSubmitted] = React.useState(false);
    const [timeLeft, setTimeLeft] = useState(10);

    if (!isOpen) return null;

    const handleContinue = (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setSubmitted(true);
        // Close modal first, then extend session
        onClose();
        // Defer the extendSession call to avoid state update during render
        setTimeout(() => {
            extendSession(); // Extend session by 1 minute instead of resetting
        }, 0);
    }

    const handleReset = (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitted(true);
        resetSession();
        onClose();
    }

    useEffect(() => {
        if (!isOpen || submitted) return; // Only start the timer when the modal is open and not submitted

        const timer = setInterval(() => {
            setTimeLeft((prevTime) => {
                if (prevTime <= 1) {
                    clearInterval(timer);
                    resetSession(); // Reset session when the timer reaches zero
                    onClose(); // Close modal when the timer reaches zero
                    return 0;
                }
                return prevTime - 1;
            });
        }, 1000);

        // Cleanup the interval when the component unmounts or modal closes
        return () => clearInterval(timer);
    }, [isOpen, submitted, onClose, resetSession]);
    return (
        <div
            className="fixed inset-0 flex items-center justify-center z-50"
            onClick={(e) => e.stopPropagation()}
        >
            {/* Overlay */}
            <div className="absolute inset-0 bg-black bg-opacity-50"></div>

            {/* Modal Card */}
            <div className="relative bg-white rounded-lg shadow-xl w-11/12 max-w-md p-6 z-10 flex flex-col items-center justify-center">
                {/* Close Button */}


                {/* Centered Content */}
                <div className="flex flex-col items-center justify-center gap-6">
                    <p className="text-xl  text-black text-center">
                        Are you still with us ?
                    </p>
                    <p className="text-lg text-gray-700">Time left: {timeLeft}s</p>



                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={handleContinue}
                            disabled={extensionCount >= 2}
                            className={`rounded-md px-4 py-2 transition-colors ${extensionCount >= 2
                                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                                    : 'bg-teal-500 text-white hover:bg-teal-600'
                                }`}
                        >
                            Continue (Extend 1 min)
                        </button>
                        <button
                            type="button"
                            onClick={handleReset}
                            className="bg-gray-500 text-white rounded-md px-4 py-2 hover:bg-gray-600 transition-colors"
                        >
                            End Session
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default TimerRessetModal;
