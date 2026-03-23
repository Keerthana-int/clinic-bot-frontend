import React, { useRef, useState, useEffect, useCallback } from 'react';
import { convertFloat32ToPCM, arrayBufferToBase64, downsampleBuffer, globalAudio } from '../services/audioService';
import { UseAudioSessionProps } from '../domain/types';
import { AUDIO_CONFIG } from '../domain/constants';
import logger from '../lib/logger';

export function useAudioSession({
    onSilence,
    onSpeechDetected,
    sendBufferedAudio,
    onPlaybackComplete
}: UseAudioSessionProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [isAudioReady, setIsAudioReady] = useState(false);
    const [isBotThinking, setIsBotThinking] = useState(false);

    // Refs
    // Using globalAudio singleton for context and gain
    const currentBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);

    const audioPlayerNodeRef = useRef<AudioWorkletNode | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const audioRecorderNodeRef = useRef<AudioWorkletNode | null>(null);
    const audioBufferRef = useRef<Uint8Array[]>([]);

    const currentAudioElementRef = useRef<HTMLAudioElement | null>(null);

    const bufferTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isRecordingRef = useRef(false);
    const speechDetectedRef = useRef(false);

    // Constants
    const { SILENCE_THRESHOLD_MS, SILENCE_AMPLITUDE_THRESHOLD } = AUDIO_CONFIG;

    // Initialize Audio Contexts
    const initializeAudio = useCallback(async () => {
        try {
            // Ensure global context is ready
            const context = globalAudio.context;
            const urlGainNode = globalAudio.urlGainNode;
            const streamGainNode = globalAudio.streamGainNode;

            // On mobile, we might need a gesture to resume
            if (context.state === 'suspended') {
                await context.resume();
            }

            // Ensure MediaStream is active
            if (!mediaStreamRef.current) {
                try {
                    logger.info("useAudioSession: Requesting microphone access.");
                    mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
                        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true }
                    });
                    logger.info("useAudioSession: Microphone access granted.");
                } catch (err) {
                    logger.error("useAudioSession: Failed to get microphone permission:", err);
                }
            }

            // Worklets registration consolidated in GlobalAudio
            await globalAudio.ensureModulesReady();

            // Add Modules - creating instances for local use
            try {
                if (audioPlayerNodeRef.current) audioPlayerNodeRef.current.disconnect();
                audioPlayerNodeRef.current = new AudioWorkletNode(globalAudio.context, 'pcm-player-processor');
                audioPlayerNodeRef.current.port.onmessage = (event: MessageEvent) => {
                    if (event.data.type === 'playback_complete') {
                        onPlaybackComplete();
                    }
                };

                // Route through the global stream gain Node
                audioPlayerNodeRef.current.connect(globalAudio.streamGainNode);

            } catch (e) { console.error("Worklet Instance Error", e); }

            setIsAudioReady(true);
            logger.info("useAudioSession: Audio initialization complete and worklets ready.");
        } catch (e) {
            logger.error("useAudioSession: Audio Initialization Error:", e);
        }
    }, [onPlaybackComplete]);


    const cleanupAudioNodes = useCallback(() => {
        if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
        if (bufferTimerRef.current) { clearInterval(bufferTimerRef.current); bufferTimerRef.current = null; }

        audioRecorderNodeRef.current?.port.close();
        audioRecorderNodeRef.current?.disconnect();
        audioRecorderNodeRef.current = null;

        sourceNodeRef.current?.disconnect();
        sourceNodeRef.current = null;

        mediaStreamRef.current?.getTracks().forEach((t: MediaStreamTrack) => t.stop());
        mediaStreamRef.current = null;

        audioBufferRef.current = [];
    }, []);

    const startRecording = useCallback(async () => {
        if (audioRecorderNodeRef.current) return;
        setIsRecording(true);
        isRecordingRef.current = true;
        speechDetectedRef.current = false;
        audioBufferRef.current = [];

        if (globalAudio.context.state === 'suspended') await globalAudio.context.resume();

        try {
            if (!mediaStreamRef.current) {
                mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true } });
            }
            sourceNodeRef.current = globalAudio.context.createMediaStreamSource(mediaStreamRef.current);
            audioRecorderNodeRef.current = new AudioWorkletNode(globalAudio.context, 'pcm-recorder-processor');

            audioRecorderNodeRef.current.port.onmessage = (e: MessageEvent) => {
                if (!isRecordingRef.current) return;

                if (!bufferTimerRef.current) {
                    bufferTimerRef.current = setInterval(() => {
                        if (audioBufferRef.current.length > 0) {
                            sendBufferedAudio(audioBufferRef.current);
                            audioBufferRef.current = [];
                        }
                    }, 200);
                }

                const inputData = e.data as Float32Array;
                let isSilent = true;
                for (let i = 0; i < inputData.length; i++) {
                    if (Math.abs(inputData[i]) > SILENCE_AMPLITUDE_THRESHOLD) {
                        isSilent = false;
                        break;
                    }
                }

                if (isSilent) {
                    if (!silenceTimerRef.current) {
                        silenceTimerRef.current = setTimeout(onSilence, SILENCE_THRESHOLD_MS);
                    }
                } else {
                    if (!speechDetectedRef.current) {
                        speechDetectedRef.current = true;
                        onSpeechDetected();
                    }
                    if (silenceTimerRef.current) {
                        clearTimeout(silenceTimerRef.current);
                        silenceTimerRef.current = null;
                    }
                }

                const currentSampleRate = globalAudio.context.sampleRate || 16000;
                const downsampledData = downsampleBuffer(inputData, currentSampleRate, 16000);
                const pcmData = convertFloat32ToPCM(downsampledData);

                audioBufferRef.current.push(new Uint8Array(pcmData));
            };

            sourceNodeRef.current.connect(audioRecorderNodeRef.current);

            if (globalAudio.context.state === 'suspended') await globalAudio.context.resume();

        } catch (err) {
            logger.error("useAudioSession: Start Recording Error", err);
            cleanupAudioNodes();
            setIsRecording(false);
            isRecordingRef.current = false;
        }
    }, [sendBufferedAudio, onSilence, onSpeechDetected, cleanupAudioNodes]);


    const stopRecordingUser = useCallback(() => {
        cleanupAudioNodes();
        setIsRecording(false);
        isRecordingRef.current = false;
    }, [cleanupAudioNodes]);

    const playAudioChunk = useCallback((buffer: ArrayBuffer) => {
        if (globalAudio.context.state === 'suspended') {
            globalAudio.context.resume().catch(e => logger.error("AudioContext Resume Error", e));
        }

        if (audioPlayerNodeRef.current && buffer && buffer.byteLength > 0) {
            try {
                audioPlayerNodeRef.current.port.postMessage(buffer);
            } catch (e) {
                console.error("Error posting audio message:", e);
            }
        }
    }, []);

    const clearAudioQueue = useCallback(() => {
        if (audioPlayerNodeRef.current) {
            audioPlayerNodeRef.current.port.postMessage({ type: 'clear' });
        }
        if (currentBufferSourceRef.current) {
            try {
                currentBufferSourceRef.current.stop();
                currentBufferSourceRef.current.disconnect();
                currentBufferSourceRef.current = null;
            } catch (e) { }
        }
        if (currentAudioElementRef.current) {
            try {
                currentAudioElementRef.current.pause();
                currentAudioElementRef.current.src = "";
                currentAudioElementRef.current = null;
            } catch (e) { }
        }
    }, []);

    const playAudioUrl = useCallback(async (url: string) => {
        await globalAudio.resume();

        const context = globalAudio.context;
        const gainNode = globalAudio.urlGainNode;

        // Stop previous URL playback
        if (currentBufferSourceRef.current) {
            try { currentBufferSourceRef.current.stop(); } catch (e) { }
            currentBufferSourceRef.current = null;
        }

        if (currentAudioElementRef.current) {
            try {
                currentAudioElementRef.current.pause();
                currentAudioElementRef.current.src = "";
                currentAudioElementRef.current = null;
            } catch (e) { }
        }

        try {
            const response = await fetch(url);

            if (!response.ok) {
                const text = await response.text();
                throw new Error(`HTTP error! status: ${response.status}, message: ${text}`);
            }

            const arrayBuffer = await response.arrayBuffer();
            const audioBuffer = await context.decodeAudioData(arrayBuffer);

            const source = context.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(gainNode);
            source.start(0);
            currentBufferSourceRef.current = source;

            source.onended = () => {
                if (currentBufferSourceRef.current === source) {
                    currentBufferSourceRef.current = null;
                }
                // Notify that playback is done
                onPlaybackComplete();
            };
        } catch (e: any) {
            logger.warn("useAudioSession: playAudioUrl WebAudio failed, trying HTML5 Audio fallback", e.message || e);

            try {
                const audio = new Audio(url);
                currentAudioElementRef.current = audio;

                audio.onended = () => {
                    if (currentAudioElementRef.current === audio) {
                        currentAudioElementRef.current = null;
                    }
                    onPlaybackComplete();
                };

                audio.onerror = (err: any) => {
                    logger.error("useAudioSession: HTMLAudioElement playback failed", err.message || err);
                    if (currentAudioElementRef.current === audio) {
                        currentAudioElementRef.current = null;
                    }
                    onPlaybackComplete();
                };

                await audio.play();
            } catch (fallbackErr: any) {
                logger.error("useAudioSession: All playback methods failed", fallbackErr.message || fallbackErr);
                onPlaybackComplete();
            }
        }
    }, [initializeAudio, onPlaybackComplete]);

    const playAudioBlob = useCallback(async (blob: Blob) => {
        await globalAudio.resume();

        try {
            const arrayBuffer = await blob.arrayBuffer();
            const audioBuffer = await globalAudio.context.decodeAudioData(arrayBuffer);

            const source = globalAudio.context.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(globalAudio.urlGainNode);
            source.start(0);
        } catch (e) {
            logger.error("useAudioSession: Failed to play audio blob", e);
        }
    }, []);

    useEffect(() => {
        return () => {
            // Memory cleanup - nothing to revoke anymore as URLs are managed by GlobalAudio
        };
    }, []);

    const resumeAudioContexts = useCallback(async () => {
        await globalAudio.resume();
    }, []);

    return {
        isRecording,
        isAudioReady,
        initializeAudio,
        startRecording,
        stopRecordingUser,
        cleanupAudioNodes,
        playAudioChunk,
        clearAudioQueue,
        resumeAudioContexts,
        isRecordingRef,
        speechDetectedRef,
        audioBufferRef,
        playAudioBlob,
        playAudioUrl
    };
}
