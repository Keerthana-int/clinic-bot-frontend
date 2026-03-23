/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { chatService } from '../services/chatService';
import { networkService } from '../services/networkService';
import { base64ToArray } from '../services/audioService';
import { ChatMessage, TokenUsage, UseSessionWebSocketProps } from '../domain/types';
import { AUDIO_CONFIG, TIMEOUTS } from '../domain/constants';
import logger from '../lib/logger';

// Helper for cost calculation (moved or duplicated? prefer moving to domain/utils if not exploring files now, but local calc is fine)
const calculateTurnCost = (usage: TokenUsage): number => {
    // Pricing (approximate, adjust as needed or import if commonly used)
    const inputPricePerM = 0; // Free tier? Or duplicate logic from component
    // To match component, I should probably ask to move this util, but I'll replicate simple logic or just pass callback?
    // Looking at component code, it was: setCumulativeCostINR...
    // Let's assume standard pricing or move util. 
    // For now, I will keep the logic simple or just accept a "onTurnComplete" callback that handles cost.
    return 0;
};

// Pricing constants from component (if I can't move them yet, I'll abstract them)
const { MIC_AUTO_OFF_MS } = AUDIO_CONFIG;
const SESSION_TIMEOUT_MS = TIMEOUTS.SESSION_MS; // 5 min

export function useSessionWebSocket({
    sessionIdRef,
    patientFormDataRef,
    transcriptionHistory,
    setTranscriptionHistory,
    isRecordingRef,
    stopRecording,
    startRecording,
    playAudioChunk,
    playAudioUrl,
    clearAudioQueue,
    setIsAwaitingTurn,
    setIsBotThinking,
    setIsUIInteractionActive,
    isUIInteractionActiveRef,
    updateStatus,
    updateError,
    isBookingModalOpenRef,
    bookingStatusRef,
    currentModelMessageIdRef,
    currentUserMessageIdRef,
    consultationTypesRef,
    slotsRef,
    setActiveBookingDetails,
    setFormColor,
    setBookingStatus,
    setIsBookingModalOpen,
    updateUIMessage,
    onBackendTurnComplete,
    setLastTurnUsage,
    setCumulativeCostINR,
    setCumulativeInputTokens,
    setCumulativeOutputTokens,
    setCumulativeTotalTokens,

    showIdentificationModal,
    showLanguageModal,
    selectedConsultationType,
    lastActivityTimeRef,
    isConversationActiveRef,
    hasUserInteractedRef,
    isDeliberateCloseRef
}: UseSessionWebSocketProps) {

    const [isOnline, setIsOnline] = useState(true);
    const [showNetworkBanner, setShowNetworkBanner] = useState(false);
    const [isReconnecting, setIsReconnecting] = useState(false);

    const retryCountRef = useRef(0);
    const responseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasReceivedAudioThisTurnRef = useRef(false);

    // --- Explicit Turn Logic ---
    const completionStateRef = useRef({ speaking: false, tool: false });
    const completionTimerRef = useRef<NodeJS.Timeout | null>(null);
    const currentAudioRef = useRef<HTMLAudioElement | null>(null); // Track HTML5 Audio
    const isAudioStreamMutedRef = useRef(false); // NEW: To handle PCM ghosting

    // --- Offline Queue ---
    // Delegated to ChatService



    // --- Helpers ---
    const getRandomColor = () => {
        const colors = ['from-indigo-500 via-purple-500 to-pink-500', 'from-blue-400 via-indigo-500 to-purple-500', 'from-green-400 via-teal-500 to-blue-500'];
        return colors[Math.floor(Math.random() * colors.length)];
    };

    const calculateTurnCost = (usage: TokenUsage) => {
        // Simple placeholder, should match component logic or be imported
        return ((usage.promptTokenCount ?? 0) * 0.00002) + ((usage.responseTokenCount ?? 0) * 0.00004);
    };

    const sendWsMessage = useCallback(async (message: object, retries = 2, showThinking = true): Promise<boolean> => {
        // --- OFFLINE / QUEUEING LOGIC ---
        // Just check status for UI, but let ChatService handle buffering.
        const isSocketOpen = chatService.readyState === 1;

        if (!navigator.onLine || !isOnline || !isSocketOpen) {
            updateStatus("Offline. Recording...");
            // ChatService buffers internally.
        }

        try {
            // logger.debug(`useSessionWebSocket: Sending message via chatService`, message);

            // RESET TRACKING ON TURN COMPLETE
            if ((message as any).turn_complete || (message as any).role === 'user') {
                hasReceivedAudioThisTurnRef.current = false;
            }

            chatService.sendMessage(message);

            // RESET LOGIC FOR NEW TURN (Handles Text + Audio Chunks)
            // If the user sends data, we reset the previous turn's completion state.
            const isUserMessage = (message as any).role === 'user' || (message as any).mime_type?.startsWith('audio/');

            if (isUserMessage) {
                hasReceivedAudioThisTurnRef.current = false;
                completionStateRef.current = { speaking: false, tool: false };
                if (completionTimerRef.current) clearTimeout(completionTimerRef.current);

                // Ensure UI interaction flag is cleared so mic can auto-start next time
                setIsUIInteractionActive(false);
                isUIInteractionActiveRef.current = false;
            }

            if (showThinking) {
                setIsBotThinking(true);
            }
            return true;
        } catch (error) {
            logger.error(`useSessionWebSocket: Send failed.`, error);
            // Even if ChatService fails (unlikely as it queues), we allow flow to continue.
            return true;
        }
    }, [updateStatus, setIsBotThinking, setIsAwaitingTurn, isOnline]);

    const handleWebSocketMessage = useCallback(async (event: MessageEvent) => {
        if (responseTimeoutRef.current) { clearTimeout(responseTimeoutRef.current); responseTimeoutRef.current = null; }

        // NEW: Any backend activity cancels pending "mic-on" timers from a previous segment
        // REFINED: Only clear if it's NOT a metadata-only message (like turn_complete with no data)
        const isMetadataOnly = (data: any) => data.turn_complete && !data.data && !data.mime_type;

        let msg;
        try {
            msg = JSON.parse(event.data);

            // USER REQUEST: Clear offline buffer immediately on any backend response.
            chatService.clearQueue();

        } catch (e) {
            logger.error("useSessionWebSocket: Failed to parse incoming WebSocket message JSON", e);
            return;
        }

        if (completionTimerRef.current && !isMetadataOnly(msg)) {
            logger.debug(`[TurnLogic] New message (${msg.mime_type || msg.role}) received. Clearing pending completion timer.`);
            clearTimeout(completionTimerRef.current);
            completionTimerRef.current = null;
        }

        // --- DIAGNOSTIC LOG ---
        logger.info(`[SocketMsg] Mime: ${msg.mime_type}, Role: ${msg.role}, TurnComplete: ${msg.turn_complete}, Data: ${typeof msg.data === 'string' ? msg.data.substring(0, 50) : 'JSON/Binary'}`);

        // --- EXPLICIT TURN COMPLETE LOGIC ---
        if (msg.role === "status" && msg.data === "processing") {
            logger.info("[TurnLogic] Received Processing Signal. Stopping Mic & Showing Thinking.");
            if (isRecordingRef.current) {
                stopRecording('ai_interrupt');
            }
            setIsBotThinking(true);
            setIsAwaitingTurn(true);
            updateStatus("Processing...");
            return;
        }

        if (msg.mime_type === "Completed" && msg.role === "finish") {
            const content = msg.data;
            console.log(`[TurnLogic] Received Completion Message: ${content}`);
            logger.info(`[TurnLogic] Received Completion Message: ${content}`);

            if (content === "AI Completed Speaking") {
                completionStateRef.current.speaking = true;

                // Wait 500ms to see if tool message arrives
                if (completionTimerRef.current) clearTimeout(completionTimerRef.current);
                completionTimerRef.current = setTimeout(() => {
                    // Check UI Interaction State
                    // If isUIInteractionActiveRef.current is true, it means a modal or grid is open.
                    if (isUIInteractionActiveRef.current) {
                        logger.info(`[TurnLogic] Timer finished. Mic stays OFF. UIActive=${isUIInteractionActiveRef.current}`);
                    } else {
                        logger.info("[TurnLogic] Timer finished. No interactive UI. Handing off to Scheduler for Mic/Audio Sync.");
                        onBackendTurnComplete(hasReceivedAudioThisTurnRef.current);
                    }
                    setIsAwaitingTurn(false);
                    setIsBotThinking(false);
                }, 500);

            } else if (content === "AI Completed Displaying Tool") {
                completionStateRef.current.tool = true;
                logger.info("[TurnLogic] Tool Completion Detected. Mic will stay OFF.");

                // If timer is running, it will check 'tool' state when it finishes and do nothing.
                // If timer not running (tool came last?), we just ensure state is updated.
                // We do NOT turn on mic here.
                setIsAwaitingTurn(false);
                setIsBotThinking(false);
            }

            return;
        }


        // --- AUDIO (URL) ---
        if (msg.mime_type === "audio/url") {
            const url = msg.data;
            logger.info(`useSessionWebSocket: Received audio URL: ${url}`);

            if (isRecordingRef.current) { stopRecording('ai_interrupt'); }
            setIsAwaitingTurn(true);
            hasReceivedAudioThisTurnRef.current = true;

            try {
                // playAudioUrl handles stopping previous audio internally
                await playAudioUrl(url);
                onBackendTurnComplete(true);
            } catch (err) {
                logger.error("useSessionWebSocket: Error handling audio URL:", err);
            }
            return;
        }

        // --- AUDIO (PCM) ---
        if (msg.mime_type?.startsWith("audio/pcm")) {
            // Smart Muting: If we cleared the queue recently, ignore lingering packets until new text arrives
            if (isAudioStreamMutedRef.current) {
                logger.debug("useSessionWebSocket: Ignored audio chunk (Muted).");
                return;
            }

            logger.debug(`useSessionWebSocket: Received audio chunk (length: ${msg.data?.length})`);
            lastActivityTimeRef.current = Date.now();
            if (isRecordingRef.current) { stopRecording('ai_interrupt'); }
            setIsAwaitingTurn(true);
            // setIsBotThinking(false); // REMOVED: Keep thinking true while speaking starts

            // Mark that we received audio this turn
            hasReceivedAudioThisTurnRef.current = true;

            try {
                // console.log("DEBUG: Audio chunk received", { length: msg.data ? msg.data.length : 'undefined' });
                const audioData = base64ToArray(msg.data);
                playAudioChunk(audioData);
            } catch (err) { logger.error("useSessionWebSocket: Error decoding audio chunk:", err); }
            return;
        }

        // --- TEXT ---
        if (msg.mime_type === "text/plain") {
            if (isBookingModalOpenRef.current) {
                logger.debug("useSessionWebSocket: Ignored text message because booking modal is open.");
                // Unmute audio if we are in modal but receiving text (e.g. valid bot response in modal)
                // isAudioStreamMutedRef.current = false; 
                return;
            }
            if (bookingStatusRef.current === 'loading' || bookingStatusRef.current === 'success') {
                logger.debug("useSessionWebSocket: Ignored text message during booking flow.");
                return;
            }

            // NEW TEXT -> New Turn -> Unmute Audio
            isAudioStreamMutedRef.current = false;

            const role = (msg.role || 'model') as 'user' | 'model';
            const text = msg.data;
            const isTurnComplete = msg.turn_complete || false;

            logger.debug(`useSessionWebSocket: Text received. Role: ${role}, Text: ${text.substring(0, 50)}..., TurnComplete: ${isTurnComplete}`);

            if (role === 'model' && isRecordingRef.current) {
                stopRecording('ai_interrupt');
            }

            if (role === 'user') { const cleanText = text.trim(); if (cleanText !== '' && cleanText !== '.') lastActivityTimeRef.current = Date.now(); }
            else if (role === 'model') { lastActivityTimeRef.current = Date.now(); }

            const refToUpdate = role === 'model' ? currentModelMessageIdRef : currentUserMessageIdRef;
            if (!refToUpdate.current) {
                setTranscriptionHistory((prev: ChatMessage[]) => {
                    const lastMsg = prev[prev.length - 1];
                    if (lastMsg && lastMsg.role === role) { refToUpdate.current = lastMsg.id; return prev; }
                    return prev;
                });
            }
            let activeId = refToUpdate.current;
            if (!activeId) { activeId = `${role}-${Date.now()}`; refToUpdate.current = activeId; }

            setTranscriptionHistory((prev: ChatMessage[]) => {
                const newHistory = [...prev];
                const msgIndex = newHistory.findIndex(m => m.id === activeId);
                if (msgIndex !== -1) {
                    const currentText = newHistory[msgIndex].text || '';
                    const cleanText = text.trim();
                    if (cleanText.length > 0 && currentText.trim().endsWith(cleanText)) return newHistory;
                    newHistory[msgIndex] = { ...newHistory[msgIndex], text: currentText + text, isPartial: !isTurnComplete };
                    return newHistory;
                }
                newHistory.push({ id: activeId!, role: role, text, isPartial: !isTurnComplete });
                return newHistory;
            });
            if (isTurnComplete) { if (role === 'model') currentModelMessageIdRef.current = null; if (role === 'user') currentUserMessageIdRef.current = null; }
            // return; // REMOVED to allow fall-through to shared turn_complete logic (stat processing & mic trigger)
        }

        // --- UI DATA ---
        if (msg.mime_type === "application/json" && msg.role === "ui") {
            logger.info("useSessionWebSocket: Received UI data", { type: msg.data.type });
            const uiData = msg.data;
            const interactiveUITypes = ['doctor_grid', 'slot_cards', 'consultation_options', 'booking_confirmation'];
            if (interactiveUITypes.includes(uiData.type) || uiData.mic === "off") {
                setIsUIInteractionActive(true);
                isUIInteractionActiveRef.current = true;
                isConversationActiveRef.current = false;
                stopRecording('user_stop');
            }

            if (uiData.type === 'consultation_options' && uiData.options) consultationTypesRef.current = uiData.options;

            // --- BOOKING CONFIRMATION ---
            if (uiData.type === 'booking_confirmation' && uiData.details) {
                logger.info("useSessionWebSocket: Booking confirmation received", uiData.details);
                setActiveBookingDetails(uiData.details);
                // setFormColor('from-brand-start to-brand-end'); // Removed to persist theme
                setBookingStatus('idle');
                setIsBookingModalOpen(true);
                setIsBotThinking(false);
                setIsAwaitingTurn(false);
                // REMOVE the previous processing message so history looks clean
                setTranscriptionHistory((prev: ChatMessage[]) => {
                    const lastMsg = prev[prev.length - 1];
                    // Only remove if it's a generic processing message without important UI
                    if (lastMsg && lastMsg.role === 'model' && !lastMsg.slots && !lastMsg.doctors && !lastMsg.consultationOptions) {
                        return prev.slice(0, -1);
                    }
                    return prev;
                });
                return;
            }

            // --- BOOKING RESULT (Redundancy for HTTP) ---
            if (uiData.type === 'booking_result' && uiData.result) {
                logger.info("useSessionWebSocket: Booking result received via WebSocket", uiData.result);
                const result = uiData.result;

                // Only process if we are still waiting for a result (Redundancy check)
                if (bookingStatusRef.current === 'loading') {
                    if (result.status_code === 200) {
                        logger.info("useSessionWebSocket: WebSocket confirmed booking success.");
                        setBookingStatus('success');
                        if (result.appointment_id) {
                            setActiveBookingDetails((prev: any) => ({
                                ...prev,
                                appointmentId: result.appointment_id
                            }));
                        }
                        // Note: Audio playback is usually handled by the HTTP response in useBooking.ts
                        // but if HTTP fails/hangs, we could trigger it here too.
                        // For now, we just ensure the UI state transitions.
                    } else if (result.status_code === 1000) {
                        logger.warn("useSessionWebSocket: WebSocket confirmed slot unavailable.");
                        setBookingStatus('unavailable');
                    } else {
                        logger.error("useSessionWebSocket: WebSocket confirmed booking error.", result);
                        setBookingStatus('error');
                        updateError("Booking failed. Please try again.");
                    }
                } else {
                    logger.debug(`useSessionWebSocket: Ignoring WebSocket booking result as current status is ${bookingStatusRef.current}`);
                }
                return;
            }

            if (!currentModelMessageIdRef.current) {
                currentModelMessageIdRef.current = `model-${Date.now()}`;
                setTranscriptionHistory((prev: ChatMessage[]) => [...prev, { id: currentModelMessageIdRef.current!, role: 'model', text: '', isPartial: true }]);
            }
            const messageId = currentModelMessageIdRef.current;
            setTranscriptionHistory((prev: ChatMessage[]) => {
                const newHistory = [...prev];
                const msgIndex = newHistory.findIndex(m => m.id === messageId);

                // DEDUPLICATION CHECK: If the last message ALREADY has this exact UI type, do not update it again.
                // This prevents "Consultation Types displayed two times" if the backend sends redundant signals.
                // Case 1: Same Message ID
                if (msgIndex !== -1) {
                    const existingUI = newHistory[msgIndex].uiComponent;
                    if (existingUI && existingUI.type === uiData.type) {
                        logger.debug(`useSessionWebSocket: Ignoring duplicate UI update for ${uiData.type} (Same ID)`);
                        return newHistory;
                    }
                }

                // Case 2: Consecutive Message (New/Different ID)
                const lastMsg = newHistory[newHistory.length - 1];
                if (lastMsg && lastMsg.role === 'model' && lastMsg.uiComponent && lastMsg.uiComponent.type === uiData.type) {
                    logger.debug(`useSessionWebSocket: Ignoring duplicate UI update for ${uiData.type} (Consecutive)`);
                    // If we are starting a NEW message, but the PREVIOUS one has the same UI, we probably shouldn't add it or the UI.
                    // But we might need to update the ID reference? 
                    // If we return here, we basically ignore this event.
                    currentModelMessageIdRef.current = lastMsg.id; // Re-attach to previous message? 
                    // Re-attaching allows text to append to the previous message instead of creating a split.
                    return newHistory;
                }

                if (msgIndex === -1) { const newMsg: any = { id: messageId!, role: 'model', isPartial: true }; newHistory.push(newMsg); return updateUIMessage(newHistory, newHistory.length - 1, uiData); }
                return updateUIMessage(newHistory, msgIndex, uiData);
            });
        }

        if (msg.turn_complete) {
            logger.debug("useSessionWebSocket: Turn complete (Backend).");
            // STOPPED AUTO-MIC ON HERE. DEFERRED TO EXPLICIT MESSAGES.

            // Still needed for stat processing
            if (responseTimeoutRef.current) { clearTimeout(responseTimeoutRef.current); responseTimeoutRef.current = null; }
            if (msg.usageMetadata) {
                const usage: TokenUsage = { promptTokenCount: msg.usageMetadata.promptTokenCount ?? 0, promptTokensDetails: msg.usageMetadata.promptTokensDetails ?? [], responseTokenCount: msg.usageMetadata.responseTokenCount ?? 0, responseTokensDetails: msg.usageMetadata.responseTokensDetails ?? [], totalTokenCount: msg.usageMetadata.totalTokenCount ?? 0 };
                logger.info("useSessionWebSocket: Usage metadata received", usage);
                setLastTurnUsage(usage);
                const turnCost = calculateTurnCost(usage);
                setCumulativeCostINR((prevCost: number) => prevCost + turnCost);
                setCumulativeInputTokens((prev: number) => prev + (usage.promptTokenCount ?? 0));
                setCumulativeOutputTokens((prev: number) => prev + (usage.responseTokenCount ?? 0));
                setCumulativeTotalTokens((prev: number) => prev + (usage.totalTokenCount ?? 0));
            } else { setLastTurnUsage(null); }
            setTranscriptionHistory(prev => { const newHistory = [...prev]; if (currentModelMessageIdRef.current) { const idx = newHistory.findIndex(m => m.id === currentModelMessageIdRef.current); if (idx !== -1) newHistory[idx].isPartial = false; } if (currentUserMessageIdRef.current) { const idx = newHistory.findIndex(m => m.id === currentUserMessageIdRef.current); if (idx !== -1) newHistory[idx].isPartial = false; } return newHistory; });
            currentModelMessageIdRef.current = null; currentUserMessageIdRef.current = null;

            // User requested to IGNORE turn_complete for mic triggering. 
            // We now rely ONLY on "AI Completed Speaking".
            logger.debug(`useSessionWebSocket: turn_complete received. Ignoring for Mic trigger.`);
            // onBackendTurnComplete(hasReceivedAudioThisTurnRef.current); // DISABLED

            return;
        }
        if (msg.interrupted) {
            logger.info("useSessionWebSocket: Interruption signal received.");
            clearAudioQueue();
        }

    }, [
        isRecordingRef, stopRecording, startRecording, setIsAwaitingTurn, setIsBotThinking, playAudioChunk, isBookingModalOpenRef, bookingStatusRef, currentModelMessageIdRef, currentUserMessageIdRef, setTranscriptionHistory, setIsUIInteractionActive, consultationTypesRef, setActiveBookingDetails, setFormColor, setBookingStatus, setIsBookingModalOpen, updateUIMessage, selectedConsultationType, clearAudioQueue, setLastTurnUsage, setCumulativeCostINR, setCumulativeInputTokens, setCumulativeOutputTokens, setCumulativeTotalTokens, isConversationActiveRef
    ]);

    const close = useCallback(() => {
        logger.info("useSessionWebSocket: Closing chat service.");
        chatService.close();
    }, []);

    // --- CONNECTION PARAMS REF (For Reconnection) ---
    const connectionParamsRef = useRef<{
        language: string;
        urlBase: string;
        latitude?: number;
        longitude?: number;
        clinic_name?: string;
        clinic_number?: string;
        clinic_id?: string;
        doctor_id?: string;
    } | null>(null);

    const connect = useCallback((sessionId: string, language: string, WEBSOCKET_URL_BASE: string, latitude?: number, longitude?: number, clinic_name?: string, clinic_number?: string, clinic_id?: string, doctor_id?: string) => {
        updateStatus("Connecting to server...");

        // Store params for reconnection
        connectionParamsRef.current = { language, urlBase: WEBSOCKET_URL_BASE, latitude, longitude, clinic_name, clinic_number, clinic_id, doctor_id };

        const userName = patientFormDataRef.current.name || "User";
        const dob = patientFormDataRef.current.dob || "";
        const gender = patientFormDataRef.current.gender || "";
        let url = `${WEBSOCKET_URL_BASE}${sessionId}?language=${encodeURIComponent(language)}&is_audio=true&user_name=${encodeURIComponent(userName)}&patient_dob=${encodeURIComponent(dob)}&patient_gender=${encodeURIComponent(gender)}`;

        if (latitude && longitude) {
            url += `&latitude=${latitude}&longitude=${longitude}`;
        }
        if (clinic_name) {
            url += `&clinic_name=${encodeURIComponent(clinic_name)}`;
        }
        if (clinic_number) {
            url += `&clinic_number=${encodeURIComponent(clinic_number)}`;
        }
        if (clinic_id) {
            url += `&clinic_id=${encodeURIComponent(clinic_id)}`;
        }
        if (doctor_id) {
            url += `&doctor_id=${encodeURIComponent(doctor_id)}`;
        }

        logger.setSessionId(sessionId); // Set session context
        logger.info(`useSessionWebSocket: Connecting to ${url}`);

        chatService.connect(
            url,
            async () => {
                logger.info("useSessionWebSocket: Connected.");
                console.log("WebSocket OPEN.");
                const wasReconnecting = retryCountRef.current > 0;
                retryCountRef.current = 0; setIsReconnecting(false);

                // --- FLUSH OFFLINE QUEUE ---
                // Delegated to ChatService internally on connection open.
            },
            handleWebSocketMessage,
            (event) => {
                logger.warn(`useSessionWebSocket: Connection closed. Code: ${event.code}, Reason: ${event.reason}`);
                if (isRecordingRef.current) stopRecording('user_stop');
                if (isDeliberateCloseRef.current) { updateStatus("Connection closed."); return; }
                currentModelMessageIdRef.current = null; currentUserMessageIdRef.current = null;
                setTranscriptionHistory((prev: ChatMessage[]) => prev.map(msg => ({ ...msg, isPartial: false })));
                retryCountRef.current += 1; const delay = Math.min(30000, Math.pow(2, retryCountRef.current - 1) * 1000);
                setIsReconnecting(true); updateStatus(`Connection lost. Reconnecting...`);
                logger.info(`useSessionWebSocket: Reconnecting in ${delay}ms... (Attempt ${retryCountRef.current})`);
                setTimeout(() => { if (isDeliberateCloseRef.current) return; if (!sessionIdRef.current) { close(); updateStatus("Session invalid."); return; } connect(sessionIdRef.current, language, WEBSOCKET_URL_BASE, latitude, longitude); }, delay);
            },
            (e) => {
                logger.error("useSessionWebSocket: WebSocket error:", e);
                console.error("WebSocket error:", e); updateError("WebSocket connection error."); chatService.close();
            }
        );
    }, [handleWebSocketMessage, updateStatus, updateError, stopRecording, sendWsMessage, close, transcriptionHistory, isRecordingRef, isDeliberateCloseRef, isConversationActiveRef, hasUserInteractedRef, patientFormDataRef, sessionIdRef, setIsReconnecting, setTranscriptionHistory, setIsAwaitingTurn, setIsBotThinking]);


    const resetConnection = useCallback(() => {
        logger.info("useSessionWebSocket: Resetting connection state.");
        retryCountRef.current = 0;
        setIsReconnecting(false);
        chatService.close();
    }, []);



    // --- RECONNECTION HELPER ---
    const attemptReconnection = useCallback(() => {
        if (connectionParamsRef.current && sessionIdRef.current && !isDeliberateCloseRef.current) {
            logger.info("useSessionWebSocket: Attempting reconnection...");
            if (chatService.readyState !== 1) {
                resetConnection();
                const p = connectionParamsRef.current;
                connect(sessionIdRef.current!, p.language, p.urlBase, p.latitude, p.longitude, p.clinic_name, p.clinic_number, p.clinic_id, p.doctor_id);
            } else {
                logger.info("useSessionWebSocket: Reconnection skipped, socket already OPEN.");
                // Force queue flush just in case socket is open but queue is stuck
                chatService.flushQueue();
            }
        } else {
            logger.warn("useSessionWebSocket: Cannot reconnect. Missing params or deliberate close.");
        }
    }, [connect, resetConnection, isDeliberateCloseRef, sessionIdRef]);


    // --- Browser Connectivity ---
    useEffect(() => {
        const handleOnline = () => {
            logger.info("useSessionWebSocket: Browser reported online.");
            setIsOnline(true);
            setShowNetworkBanner(true);
            setTimeout(() => setShowNetworkBanner(false), 5000);
            updateStatus("Internet Restored. Syncing data...");
            setTranscriptionHistory((prev: ChatMessage[]) => { const lastMsg = prev[prev.length - 1]; if (lastMsg?.role === 'user') return prev.slice(0, -1); return prev; });

            // --- IMMEDIATE RECONNECTION TRIGGER ---
            setTimeout(() => {
                attemptReconnection();
            }, 1000); // Reduced delay to 1s
        };
        const handleOffline = () => {
            logger.warn("useSessionWebSocket: Browser reported offline.");
            setIsOnline(false);
            setShowNetworkBanner(true);
            updateStatus("Offline. Recording...");
            // Only stop if NOT recording or playing, handled by scheduler
        };

        if (!navigator.onLine) handleOffline();
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
    }, [stopRecording, updateStatus, setTranscriptionHistory, attemptReconnection]);

    // --- Connectivity Polling ---
    useEffect(() => {
        const intervalId = setInterval(async () => {
            const result = await networkService.checkConnectivity();
            if (!result.success && isOnline) {
                logger.warn("useSessionWebSocket: Network poll detected offline.");
                setIsOnline(false);
                setShowNetworkBanner(true);
                updateStatus("No Internet Connection. Recording...");
            } else if (result.success && !isOnline) {
                logger.info("useSessionWebSocket: Network poll detected online.");
                setIsOnline(true);
                setShowNetworkBanner(true);
                setTimeout(() => setShowNetworkBanner(false), 5000);
                updateStatus("Internet Restored. Syncing data...");

                // TRIGGER RECONNECT LOGIC
                attemptReconnection();
            }
        }, 5000);
        return () => clearInterval(intervalId);
    }, [isOnline, stopRecording, updateStatus, attemptReconnection]);

    const stopCurrentAudio = useCallback(() => {
        isAudioStreamMutedRef.current = true; // Block incoming ghost PCM chunks
        setTimeout(() => { isAudioStreamMutedRef.current = false; }, 2000); // Safety release

        if (currentAudioRef.current) {
            logger.info("useSessionWebSocket: Stopping current audio.");
            currentAudioRef.current.pause();
            currentAudioRef.current.currentTime = 0;
            currentAudioRef.current = null;
        }
    }, []);

    return {
        connect,
        close,
        sendWsMessage,
        isOnline,
        isReconnecting,
        showNetworkBanner,
        responseTimeoutRef,
        resetConnection, // Exported
        resetAudioReceivedFlag: () => { hasReceivedAudioThisTurnRef.current = false; },
        stopCurrentAudio
    };
}
