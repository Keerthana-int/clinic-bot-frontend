import { useState, useRef, useCallback, useEffect } from 'react';
import { useAudioSession } from './useAudioSession';
import { arrayBufferToBase64 } from '../services/audioService';
import { ENV, WS_CONFIG } from '../domain/constants';

const BASE_URL = ENV.API_URL;
const WS_PROTOCOL = BASE_URL.startsWith('https') ? 'wss' : 'ws';
const WS_HOST = BASE_URL.replace(/^https?:\/\//, '');

// Use explicit ENV if provided, else derive from API_URL
const WS_ENDPOINT = ENV.FORM_ASSISTANT_WS_URL || `${WS_PROTOCOL}://${WS_HOST}/api${WS_CONFIG.FORM_ASSISTANT_PATH}`;
console.log("WS_ENDPOINT", WS_ENDPOINT);

export function useFormAssistant(onUpdate: (data: any) => void) {
    const [isConnecting, setIsConnecting] = useState(false);
    const [isConnected, setIsConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);
    const sessionIdRef = useRef(`form-${Date.now()}`);

    // Send Audio Handler
    const handleSendBufferedAudio = useCallback((chunk: Uint8Array[]) => {
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

        let totalLength = 0;
        for (const c of chunk) totalLength += c.length;
        let combinedBuffer = new Uint8Array(totalLength);
        let offset = 0;
        for (const c of chunk) { combinedBuffer.set(c, offset); offset += c.length; }

        const msg = {
            mime_type: "audio/pcm;rate=16000",
            data: arrayBufferToBase64(combinedBuffer.buffer)
        };
        console.log(`[FormAssistant] Sending Audio Chunk: ${totalLength} bytes`);
        wsRef.current.send(JSON.stringify(msg));
    }, []);

    // Audio Session Hook
    const {
        isRecording,
        startRecording: startAudioRecording,
        stopRecordingUser: stopAudioRecording,
        initializeAudio,
        isAudioReady,
        resumeAudioContexts,
        playAudioChunk: playSessionAudio,
        playAudioBlob: playSessionBlob, // Destructure
        clearAudioQueue
    } = useAudioSession({
        onSilence: () => {
            // Optional: Stop logic here if desired
        },
        onSpeechDetected: () => { },
        sendBufferedAudio: handleSendBufferedAudio,
        onPlaybackComplete: () => { }
    });

    // Connect Logic
    const connect = useCallback(() => {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;

        setIsConnecting(true);
        const url = `${WS_ENDPOINT}${sessionIdRef.current}`;
        console.log("Connecting to Form Assistant:", url);

        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log("Form Assistant WS Open");
            setIsConnected(true);
            setIsConnecting(false);
        };

        ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === 'extraction') {
                    console.log("Extracted Data:", msg.data);
                    onUpdate(msg.data);
                    // Requirement: Stop mic when data received
                    stopAudioRecording();
                }
            } catch (e) {
                console.error("Form Assistant Msg Error:", e);
            }
        };

        ws.onclose = () => {
            console.log("Form Assistant WS Closed");
            setIsConnected(false);
            setIsConnecting(false);
            stopAudioRecording();
        };

        ws.onerror = (e) => {
            console.error("Form Assistant WS Error:", e);
        };
    }, [onUpdate, stopAudioRecording, WS_ENDPOINT]);

    // Toggle Logic
    const toggleRecording = useCallback(async () => {
        if (isRecording) {
            stopAudioRecording();
        } else {
            if (!isAudioReady) await initializeAudio();
            await resumeAudioContexts();

            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                connect();
            }

            // Start recording. Note: If WS isn't ready immediately, initial chunks might be lost 
            // if handleSendBufferedAudio returns early. 
            // Ideally we wait for WS open, but for snappy UI we start. 
            // AudioSession buffers a bit (200ms).
            startAudioRecording();
        }
    }, [isRecording, stopAudioRecording, isAudioReady, initializeAudio, resumeAudioContexts, connect, startAudioRecording]);

    useEffect(() => {
        return () => {
            wsRef.current?.close();
        }
    }, []);

    return {
        isRecording,
        toggleRecording,
        isAudioReady,
        playAudioChunk: playSessionAudio,
        playAudioBlob: playSessionBlob, // Return
        clearAudioQueue
    };
}
