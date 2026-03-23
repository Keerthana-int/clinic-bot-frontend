"use client";

import { useState, useRef, useEffect } from "react";

export default function SlideToCancel({ onCancel }) {
  const containerRef = useRef(null);
  const [pos, setPos] = useState(0); // will set on mount
  const startX = useRef(0);
  const startPos = useRef(0);
  const triggered = useRef(false);

  // Set initial position dynamically based on container width
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const max = container.getBoundingClientRect().width - 40; // arrow width = 40
    setPos(max);
  }, []);

  const handleMove = (clientX) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const max = rect.width - 40;
    const center = max / 2;

    let newX = startPos.current + (clientX - startX.current);

    // Clamp to valid range
    newX = Math.max(0, Math.min(max, newX));
    setPos(newX);

    // Trigger cancel once when slider crosses the center
    if (!triggered.current && newX <= center) {
      triggered.current = true;
      onCancel?.();

      // Reset slider to the right after cancel
      setPos(max);
    }
  };

  const startDrag = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;

    startX.current = clientX;
    startPos.current = pos;
    triggered.current = false;

    window.addEventListener("mousemove", onDrag);
    window.addEventListener("mouseup", stopDrag);
    window.addEventListener("touchmove", onDrag);
    window.addEventListener("touchend", stopDrag);
  };

  const onDrag = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    handleMove(clientX);
  };

  const stopDrag = () => {
    window.removeEventListener("mousemove", onDrag);
    window.removeEventListener("mouseup", stopDrag);
    window.removeEventListener("touchmove", onDrag);
    window.removeEventListener("touchend", stopDrag);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full sm:w-[160px] h-10 rounded-full overflow-hidden 
                 flex items-center px-3 gap-3
                 bg-gradient-to-r from-gray-200 to-white"
    >
      <span className="flex-1 text-gray-600 text-sm whitespace-nowrap text-center sm:text-left">
        Slide to cancel
      </span>

      <div
        onMouseDown={startDrag}
        onTouchStart={startDrag}
        className="absolute top-0 w-10 h-10 bg-white rounded-full shadow-md flex items-center justify-center cursor-pointer touch-none"
        style={{ left: `${pos}px` }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4 text-gray-700"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>
      </div>
    </div>
  );
}
