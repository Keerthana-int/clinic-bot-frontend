import { useEffect, useRef, useState } from "react";
import { Mic, Send } from "lucide-react";
import { VoiceWaveProps } from "../../domain/types";
import { globalAudio } from "../../services/audioService";

export default function VoiceWave({ isRecording, stopRecording, color }: VoiceWaveProps) {
  const barsRef = useRef<HTMLDivElement[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const totalBars = 40;

  // State to track the volume level (if the mic is mute/low)
  const [isMicMuted, setIsMicMuted] = useState(false);

  // State to track the current recording time
  const [recordingTime, setRecordingTime] = useState(0);

  // Smooth interpolation function
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const startMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      await globalAudio.resume();
      const audioCtx = globalAudio.context;
      audioContextRef.current = audioCtx;

      const mic = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;

      mic.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const centerIndex = Math.floor(totalBars / 2);

      const smoothHeights = Array(totalBars).fill(0.15);

      let lastUpdateTime = Date.now(); // Keep track of the last time the timer was updated

      function animate() {
        if (!isRecording) return;

        analyser.getByteFrequencyData(data);

        // Check if mic is muted (volume is very low)
        let isSilent = true;
        for (let i = 0; i < data.length; i++) {
          if (data[i] > 0) {
            isSilent = false;
            break;
          }
        }

        setIsMicMuted(isSilent); // Set the mic state as muted if silent

        // If mic is not silent, update recording time
        if (!isSilent) {
          const currentTime = Date.now();
          const deltaTime = currentTime - lastUpdateTime;

          // Update the timer only if it's been 1 second or more since the last update
          if (deltaTime >= 1000) {
            setRecordingTime((prevTime) => prevTime + 1);
            lastUpdateTime = currentTime;
          }
        }

        // Animate the bars based on sound
        for (let i = 0; i < centerIndex; i++) {
          const dataIndex = i * 2;
          let value = data[dataIndex] || 0;

          if (value < 20) value = 0; // noise gate

          const falloff = 1 - i / centerIndex;
          const ripple = Math.abs(Math.cos(i * 0.6)) + 0.25;

          let targetScale = (value / 100) * falloff * ripple;

          if (targetScale < 0.15) targetScale = 0.15;
          if (targetScale > 1.5) targetScale = 1.5;

          const leftIndex = centerIndex - 1 - i;
          const rightIndex = centerIndex + i;

          smoothHeights[leftIndex] = lerp(smoothHeights[leftIndex], targetScale, 0.15);
          smoothHeights[rightIndex] = lerp(smoothHeights[rightIndex], targetScale, 0.15);

          const leftBar = barsRef.current[leftIndex];
          const rightBar = barsRef.current[rightIndex];

          if (leftBar) leftBar.style.transform = `scaleY(${smoothHeights[leftIndex]})`;
          if (rightBar) rightBar.style.transform = `scaleY(${smoothHeights[rightIndex]})`;
        }

        animationFrameRef.current = requestAnimationFrame(animate);
      }

      animate();
    } catch (e) {
      console.error("Mic Error:", e);
    }
  };

  const stopMic = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);

    // Using global context, do NOT close it. Just null the local ref.
    if (audioContextRef.current) {
      audioContextRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    barsRef.current.forEach((bar) => {
      if (bar) bar.style.transform = "scaleY(0.15)";
    });
  };

  useEffect(() => {
    if (isRecording) startMic();
    else stopMic();

    return () => stopMic();
  }, [isRecording]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // const handleMouseLeave = () => {
  //   // Hide the second button if the mouse leaves the div
  //   console.log("Asdasd")

  //   if (isRecording) {
  //     stopRecording()
  //   }

  // }

  return (
    <div className="flex items-center gap-2 bg-white rounded-full px-4 py-3 shadow-sm">
      <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse flex-shrink-0" />
      <span className="text-sm text-gray-700 flex-shrink-0">{formatTime(recordingTime)}</span>
      <div className="flex-1 flex items-center gap-0.5 overflow-hidden">
        {[...Array(30)].map((_, i) => {
          const barHeight = isMicMuted
            ? "12px" // Set to 12px when the mic is muted or silent
            : `${Math.sin((recordingTime * 5 + i) / 2) * 8 + 12}px`; // Otherwise use the dynamic height

          const gradientClass = color ? `bg-gradient-to-r ${color}` : "bg-gradient-to-r from-brand-start to-brand-end";

          return (
            <div
              key={i}
              className={`flex-1 rounded-full transition-all min-w-[2px] animate-bar ${gradientClass}`}
              style={{
                height: barHeight,
                opacity: 0.7,
              }}
            />
          );
        })}
      </div>
      <button
        onClick={stopRecording}
        className={`p-2.5 bg-gradient-to-br shadow-lg mb-2 text-white rounded-full active:opacity-90 transition-opacity flex-shrink-0 
    ${color ? `bg-gradient-to-r ${color}` : "from-brand-start to-brand-end"} 
    ${isRecording ? ' animate-zoomInOut' : ''}`}
      >
        {isRecording ? <Mic className="w-5 h-5" /> : <Send className="w-5 h-5" />}
      </button>

    </div>
  );
}
