'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
// Trigger hot reload for new translation keys
import { Mic, Send, RotateCcw, MoreVertical, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ScrollArea } from '../components/ui/scroll-area';
import { arrayBufferToBase64 } from '../services/audioService';
import { cn } from '../lib/utils';
import { chatService } from '../services/chatService';
import { networkService } from '../services/networkService';
import { geolocationService } from '../services/geolocationService';
import { useBooking } from '../hooks/useBooking';
import { useAudioSession } from '../hooks/useAudioSession';
import { useSessionWebSocket } from '../hooks/useSessionWebSocket';
import logger from '../lib/logger';
import "../components/ui/embla.css";
import { IdentificationForm } from '../components/ui/IdentificationForm';
import VoiceWave from './ui/voice_icons';
import { ChatMessage, TokenUsage, ClinicDetails, UserIdentityData, ConfigSchema } from '../domain/types';
import { NetworkStatusBanner } from '../components/ui/NetworkStatusBanner';
import { BookingTicketModal } from '../components/ui/BookingTicketModal';
import { LanguageModal } from './ui/LanguageModal';
import { MessageBubble } from './ui/MessageBubble';
import { ENV, TIMEOUTS, API_ENDPOINTS, AUDIO_CONFIG, languageData, COLOR_THEMES, API_ROUTE_PREFIX, LANGUAGE_ISO_MAP, LARGE_FONT_LANGUAGES } from '../domain/constants';
import translations from '../domain/translations.json';



// ... (Constants unchanged)

export function AppointmentScheduler() {
  // --- STATE ---
  const [clinicDetails, setClinicDetails] = useState<ClinicDetails | null>(null);
  const [isClinicLoading, setIsClinicLoading] = useState(true);
  const [clinicError, setClinicError] = useState<string | null>(null);

  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(true);
  const [inputText, setInputText] = useState('');
  const [status, setStatus] = useState("Click microphone to speak");
  const [error, setError] = useState<string | null>(null);
  const [transcriptionHistory, setTranscriptionHistory] = useState<ChatMessage[]>([]);
  const [awaitingLocationPermission, setAwaitingLocationPermission] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState<string>("");

  const [showLanguageModal, setShowLanguageModal] = useState(true);
  const [showIdentificationModal, setShowIdentificationModal] = useState(false);

  const [isAwaitingTurn, setIsAwaitingTurn] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');

  const currentLanguageKey = React.useMemo(() => {
    return LANGUAGE_ISO_MAP[selectedLanguage.toLowerCase() as keyof typeof LANGUAGE_ISO_MAP] || 'en';
  }, [selectedLanguage]);

  const isLargeFont = LARGE_FONT_LANGUAGES.includes(currentLanguageKey);

  const t = translations[currentLanguageKey as keyof typeof translations] || translations.en;
  const en = translations.en;

  const getText = useCallback((key: string) => {
    return (t as Record<string, string>)[key] || (en as Record<string, string>)[key] || key;
  }, [t, en]);

  const [appTitle, setAppTitle] = useState('LinQMD');
  const [contactMode, setContactMode] = useState<'phone' | 'email' | 'both'>('phone');
  const [askAddress, setAskAddress] = useState(false);

  const [isUIInteractionActive, setIsUIInteractionActive] = useState(false);
  const [inputFieldFocused, setInputFieldFocused] = useState(false);

  const [isOnline, setIsOnline] = useState(true);
  const [showNetworkBanner, setShowNetworkBanner] = useState(false);

  const [selectedConsultationType, setSelectedConsultationType] = useState<string>("");

  const [patientFormData, setPatientFormData] = useState<any>({
    name: '', dob: '', gender: '', email: '', phone: '', consent: false, contactType: 'phone',
  });

  const [lastTurnUsage, setLastTurnUsage] = useState<TokenUsage | null>(null);
  const [cumulativeCostINR, setCumulativeCostINR] = useState(0);
  const [cumulativeInputTokens, setCumulativeInputTokens] = useState(0);
  const [cumulativeOutputTokens, setCumulativeOutputTokens] = useState(0);
  const [cumulativeTotalTokens, setCumulativeTotalTokens] = useState(0);
  const [isCheckingConnectivity, setIsCheckingConnectivity] = useState(false);
  const [isBotThinking, setIsBotThinking] = useState(true);
  const [allowedLanguages, setAllowedLanguages] = useState<string[] | undefined>(undefined);


  // --- REFS ---
  const isUIInteractionActiveRef = useRef(false);
  const hasUserInteractedRef = useRef(false);
  const patientFormDataRef = useRef(patientFormData);
  const consultationTypesRef = useRef<string[]>([]);
  const slotsRef = useRef<any[]>([]);
  const responseTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const isDeliberateCloseRef = useRef(false);
  const isConversationActiveRef = useRef(false);
  const lastActivityTimeRef = useRef<number>(Date.now());
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const currentModelMessageIdRef = useRef<string | null>(null);
  const currentUserMessageIdRef = useRef<string | null>(null);
  const sendWsMessageRef = useRef<any>(null);
  const lastTurnHadUI = useRef(false);
  const turnCompleteReceivedRef = useRef(false);
  const isAudioPlayingRef = useRef(false);
  const finishTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const startRecordingRef = useRef<any>(null);
  const stopRecordingRef = useRef<any>(null);
  const sendTextMessageImplementationRef = useRef<any>(null);

  const dynamicClinicName = clinicDetails?.clinic_name || "Default Clinic";

  // Updates Refs
  useEffect(() => { patientFormDataRef.current = patientFormData; }, [patientFormData]);
  useEffect(() => { isUIInteractionActiveRef.current = isUIInteractionActive; }, [isUIInteractionActive]);

  // Fetch Clinic Info and Parse Config
  useEffect(() => {
    const fetchClinicDetails = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        let clinicId = searchParams.get('clinic_id');
        let doctorId = searchParams.get('doctor_id');
        let configLanguages: string[] | undefined;
        let configGradient: string | undefined;
        let titleFromConfig: string | undefined;

        // Parse Config Param from Base64
        const configParam = searchParams.get('config');
        if (configParam) {
          try {
            const decodedConfig = atob(configParam);
            const config: ConfigSchema = JSON.parse(decodedConfig);

            if (config.clinic_id) clinicId = config.clinic_id;
            if (config.languages) configLanguages = config.languages;
            if (config.gradient) configGradient = config.gradient;
            if (config.title) {
              setAppTitle(config.title);
              titleFromConfig = config.title;
            }
            if (config.contact_mode) setContactMode(config.contact_mode);
            if (config.ask_address !== undefined) {
              setAskAddress(config.ask_address === true || config.ask_address === 'yes' || config.ask_address === 'true');
            }

            logger.info("Parsed URL Config (Base64):", config);
          } catch (e) {
            logger.error("Failed to parse config param", e);
          }
        }

        // --- MANUAL OVERRIDES ---
        // Allow manual URL params to override Base64 config
        const manualClinicId = searchParams.get('clinic_id');
        const manualLanguages = searchParams.get('languages');
        const manualGradient = searchParams.get('gradient');
        const manualTitle = searchParams.get('title');
        const manualContactMode = searchParams.get('contact_mode');
        const manualAskAddress = searchParams.get('ask_address'); // 'yes', 'true', '1'

        if (manualClinicId) {
          clinicId = manualClinicId;
          logger.info(`Validating override: clinic_id=${clinicId}`);
        }

        const manualDoctorId = searchParams.get('doctor_id');
        if (manualDoctorId) {
          doctorId = manualDoctorId;
          logger.info(`Validating override: doctor_id=${doctorId}`);
        }

        if (manualLanguages) {
          // split by comma, trim whitespace
          configLanguages = manualLanguages.split(',').map(l => l.trim()).filter(Boolean);
          logger.info(`Validating override: languages=${configLanguages}`);
        }

        if (manualGradient) {
          configGradient = manualGradient;
          logger.info(`Validating override: gradient=${configGradient}`);
        }

        if (manualTitle) {
          setAppTitle(manualTitle);
          logger.info(`Validating override: title=${manualTitle}`);
        }

        if (manualContactMode === 'phone' || manualContactMode === 'email' || manualContactMode === 'both') {
          setContactMode(manualContactMode);
          logger.info(`Validating override: contact_mode=${manualContactMode}`);
        }

        if (manualAskAddress) {
          setAskAddress(manualAskAddress === 'yes' || manualAskAddress === 'true');
          logger.info(`Validating override: ask_address=${manualAskAddress}`);
        }

        if (configGradient) {
          // Check if it's a theme name, otherwise assume it's valid classes
          const themeClasses = COLOR_THEMES[configGradient] || configGradient;
          setFormColor(themeClasses);
        }

        // Filter Languages if provided
        if (configLanguages && configLanguages.length > 0) {
          // We will handle filtering in the LanguageModal via a prop or separate state
          // For now, let's store it in a ref or state to pass down
          // Since LanguageModal is a child, we need to pass this data to it.
          // Let's assume we update the state `allowedLanguages`
          setAllowedLanguages(configLanguages);
        }

        if (!clinicId && !doctorId) {
          setClinicError("No clinic_id or doctor_id found in URL.");
          setIsClinicLoading(false);
          return;
        }

        if (doctorId && !clinicId) {
          // Case: Only Doctor ID is present
          const endpoint = `${ENV.API_URL}${API_ROUTE_PREFIX}/doctor/details`;
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ doctor_id: doctorId }),
          });

          const data = await response.json();
          if (data.status === 200 && data.data) {
            // We might need to extract clinic info from the doctor details if available
            // Assuming doctor details might have a primary clinic or similar
            const doctorData = data.data;

            // Fallback clinic details if doctor doesn't have explicit clinic link in this context
            // For now, we just ensure we have *something* so the UI doesn't crash
            // If the backend returns clinics list, we pick the first one
            let derivedClinicId = "unknown";
            let derivedClinicName = "LinQMD Doctor";

            if (doctorData.clinics && doctorData.clinics.length > 0) {
              if (doctorData.clinics.length === 1) {
                derivedClinicId = doctorData.clinics[0].clinic_id;
                derivedClinicName = doctorData.clinics[0].clinic_name;
              } else {
                // Multiple clinics found: Let the user select via bot interaction
                derivedClinicId = "";
                derivedClinicName = "Select Clinic";
              }
            }

            setClinicDetails({
              clinic_id: derivedClinicId.toString(),
              clinic_target_id: 0, // Placeholder
              clinic_name: derivedClinicName,
              clinic_phone_number: ""
            });

            setSelectedDoctorName(doctorData.name);
            if (!manualTitle && !titleFromConfig) {
              setAppTitle(doctorData.name);
            }

            setIsClinicLoading(false);
            logger.info(`Doctor Details Loaded: ${doctorData.name}`);
            return;
          } else {
            setClinicError(data.msg || "Failed to load doctor details.");
            setIsClinicLoading(false);
            return;
          }
        }

        // Case: Clinic ID is present (Standard flow)
        const endpoint = ENV.CLINIC_DETAILS_URL || `${ENV.API_URL}${API_ENDPOINTS.CLINIC_DETAILS}`;
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clinic_id: clinicId }),
        });

        const data = await response.json();
        if (data.status === 200 && data.data) {
          setClinicDetails({ ...data.data, clinic_id: clinicId });
          setIsClinicLoading(false);
          logger.info(`Clinic Loaded: ${data.data.clinic_name}`);
        } else {
          setClinicError(data.msg || "Failed to load clinic details.");
          setIsClinicLoading(false);
        }
      } catch (err) {
        setClinicError("Unable to load the page. Please contact admin.");
        setIsClinicLoading(false);
        logger.error("Clinic Fetch Error", err);
      }
    };

    fetchClinicDetails();
  }, []);

  // Initialize & Cleanup
  useEffect(() => {
    const initializeComponent = async () => {
      try {
        fetch(`${ENV.API_URL}${API_ENDPOINTS.CLEANUP_SESSIONS}`, { method: 'POST' })
          .then(res => res.json())
          .then(res => logger.info("Cleanup initiated:", res))
          .catch(err => logger.warn("Cleanup failed:", err));
      } catch (e) {
        console.warn("Cleanup trigger error:", e);
      }
    };
    initializeComponent();
  }, []);

  const checkInternetConnectivity = async (): Promise<{ success: boolean; reason: string }> => {
    return networkService.checkConnectivity();
  };

  const updateStatus = useCallback((msg: string) => { setStatus(msg); setError(''); }, []);
  const updateError = useCallback((msg: string) => { console.error(`[ERROR] ${msg}`); setError(msg); setStatus(''); }, []);

  // --- AUDIO & SOCKET LOGIC ---

  const handleResponseTimeout = useCallback(() => {
    logger.warn("AppointmentScheduler: Response timeout triggered.");
    console.warn("Response timeout: AI did not respond in time.");
    setIsAwaitingTurn(false);
    setIsBotThinking(false);
    setIsUIInteractionActive(false);
    updateStatus("No response. Tap mic to try again.");
    if (isRecordingRef.current) stopRecording('user_stop');
  }, [updateStatus]);

  const startResponseTimeout = useCallback(() => {
    if (responseTimeoutRef.current) clearTimeout(responseTimeoutRef.current);
    responseTimeoutRef.current = setTimeout(handleResponseTimeout, TIMEOUTS.RESPONSE_MS);
  }, [handleResponseTimeout]);

  const sendWsMessage = useCallback(async (message: object, retries = 2, showThinking = true): Promise<boolean> => {
    if (sendWsMessageRef.current) {
      return sendWsMessageRef.current(message, retries, showThinking);
    }
    console.warn("sendWsMessage called before WebSocket initialization");
    return false;
  }, []);

  const _getUserLocation = useCallback(async (tool_id: string) => {
    logger.info("AppointmentScheduler: Requesting user location...");

    // Check if location is already selected manually
    const manualLat = patientFormDataRef.current.latitude;
    const manualLng = patientFormDataRef.current.longitude;

    if (manualLat && manualLng) {
      logger.info("AppointmentScheduler: Using manually selected location.", { lat: manualLat, lng: manualLng });
      sendWsMessage({ mime_type: "application/json", data: { name: "get_user_location", response: { latitude: manualLat, longitude: manualLng }, id: tool_id } });
      return;
    }

    setAwaitingLocationPermission(true);
    try {
      const position = await geolocationService.getCurrentPosition();
      setAwaitingLocationPermission(false);
      logger.info("AppointmentScheduler: Location retrieved.", { lat: position.coords.latitude, lng: position.coords.longitude });
      sendWsMessage({ mime_type: "application/json", data: { name: "get_user_location", response: { latitude: position.coords.latitude, longitude: position.coords.longitude }, id: tool_id } });
    } catch (error: any) {
      setAwaitingLocationPermission(false);
      logger.error("AppointmentScheduler: Location access failed or denied.", error);
      sendWsMessage({ mime_type: "application/json", data: { name: "get_user_location", error: error.message || "Geolocation failed", id: tool_id } });
    }
  }, [sendWsMessage]);

  const executeFinishTurn = useCallback(() => {
    if (!turnCompleteReceivedRef.current) {
      console.log("executeFinishTurn aborted (Ref reset by user action).");
      return;
    }
    if (isAudioPlayingRef.current) {
      console.log("executeFinishTurn aborted (Audio is still playing).");
      return;
    }

    lastActivityTimeRef.current = Date.now();
    setIsAwaitingTurn(false);

    const shouldAutoStart = isConversationActiveRef.current &&
      !isUIInteractionActiveRef.current &&
      hasUserInteractedRef.current &&
      !showIdentificationModal &&
      !isBookingModalOpenRef.current &&
      !lastTurnHadUI.current;

    console.log("[TurnLogic] executeFinishTurn Check:", {
      shouldAutoStart,
      isConversationActive: isConversationActiveRef.current,
      notUIActive: !isUIInteractionActiveRef.current,
      hasUserInteracted: hasUserInteractedRef.current,
      notShowID: !showIdentificationModal,
      notBookModal: !isBookingModalOpenRef.current,
      notLastTurnUI: !lastTurnHadUI.current
    });

    if (shouldAutoStart) {
      console.log("Auto-resuming microphone (Turn Complete)...");
      if (startRecordingRef.current) startRecordingRef.current();
    } else {
      setIsBotThinking(false);
      updateStatus("Click mic to talk");
    }

    finishTurnTimeoutRef.current = null;
  }, [setIsAwaitingTurn, setIsBotThinking, showIdentificationModal]);

  const handleBackendTurnComplete = useCallback((hasReceivedAudio: boolean) => {
    turnCompleteReceivedRef.current = true;
    console.log("Backend Turn Complete. HasAudio:", hasReceivedAudio, "IsAudioPlaying:", isAudioPlayingRef.current);

    if (finishTurnTimeoutRef.current) clearTimeout(finishTurnTimeoutRef.current);

    if (!hasReceivedAudio) {
      executeFinishTurn();
    } else {
      if (!isAudioPlayingRef.current) {
        console.log("Audio finished before Backend. Scheduling finish...");
        finishTurnTimeoutRef.current = setTimeout(executeFinishTurn, 100);
      }
    }
  }, [executeFinishTurn]);

  const handleAudioPlaybackComplete = useCallback(() => {
    isAudioPlayingRef.current = false;
    console.log("Audio Playback Complete. BackendDone:", turnCompleteReceivedRef.current);

    if (finishTurnTimeoutRef.current) clearTimeout(finishTurnTimeoutRef.current);

    if (turnCompleteReceivedRef.current) {
      finishTurnTimeoutRef.current = setTimeout(executeFinishTurn, 100);
    }
  }, [executeFinishTurn]);

  const handleSendBufferedAudio = useCallback((chunk: Uint8Array[]) => {
    if (chunk.length === 0) return;
    let totalLength = 0;
    for (const c of chunk) totalLength += c.length;
    let combinedBuffer = new Uint8Array(totalLength);
    let offset = 0;
    for (const c of chunk) { combinedBuffer.set(c, offset); offset += c.length; }

    const msgId = `audio-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    console.log(`[Scheduler] Generating Audio Chunk. ID: ${msgId}, Size: ${totalLength}`);
    sendWsMessage({
      id: msgId,
      mime_type: "audio/pcm",
      data: arrayBufferToBase64(combinedBuffer.buffer),
      turn_complete: false
    }, 2, false);
  }, [sendWsMessage]);

  const handleSilence = useCallback(() => {
    if (stopRecordingRef.current) stopRecordingRef.current('silence');
  }, []);

  const handleSpeechDetected = useCallback(() => {
    lastActivityTimeRef.current = Date.now();
  }, []);

  const {
    isRecording,
    isAudioReady,
    initializeAudio,
    startRecording: startRecordingSession,
    stopRecordingUser,
    cleanupAudioNodes,
    playAudioChunk: originalPlayAudioChunk,
    clearAudioQueue,
    isRecordingRef,
    speechDetectedRef,
    audioBufferRef,
    resumeAudioContexts,
    playAudioUrl: originalPlayAudioUrl
  } = useAudioSession({
    onSilence: handleSilence,
    onSpeechDetected: handleSpeechDetected,
    sendBufferedAudio: handleSendBufferedAudio,
    onPlaybackComplete: handleAudioPlaybackComplete
  });

  const playAudioUrl = useCallback(async (url: string) => {
    isAudioPlayingRef.current = true;
    return originalPlayAudioUrl(url);
  }, [originalPlayAudioUrl]);

  const playAudioChunk = useCallback((buffer: ArrayBuffer) => {
    isAudioPlayingRef.current = true;
    originalPlayAudioChunk(buffer);
  }, [originalPlayAudioChunk]);

  const stopRecording = useCallback((reason: 'user_stop' | 'silence' | 'ai_interrupt') => {
    if (!isRecordingRef.current) return;

    if (reason === 'user_stop') {
      let totalSamples = 0; audioBufferRef.current.forEach(chunk => totalSamples += chunk.length);
      const durationMs = (totalSamples / 16000) * 1000;
      if (durationMs < AUDIO_CONFIG.MIN_SPEECH_DURATION_MS) { stopRecordingUser(); updateStatus('Microphone off.'); return; }

      if (!speechDetectedRef.current) isConversationActiveRef.current = false;
      stopRecordingUser();
      updateStatus('Microphone off.');

    } else if (reason === 'ai_interrupt') {
      if (finishTurnTimeoutRef.current) {
        logger.debug("[TurnLogic] AI Interrupted. Clearing pending turn timeout.");
        clearTimeout(finishTurnTimeoutRef.current);
        finishTurnTimeoutRef.current = null;
      }
      stopRecordingUser();
      updateStatus('AI Speaking...');
    } else if (reason === 'silence') {
      if (speechDetectedRef.current) {
        let totalLength = 0;
        for (const c of audioBufferRef.current) totalLength += c.length;
        let combinedBuffer = new Uint8Array(totalLength);
        let offset = 0;
        for (const c of audioBufferRef.current) { combinedBuffer.set(c, offset); offset += c.length; }

        const msgId = `audio-final-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        sendWsMessage({
          id: msgId,
          mime_type: "audio/pcm",
          data: arrayBufferToBase64(combinedBuffer.buffer),
          turn_complete: true
        }, 2, false);
        audioBufferRef.current = [];

        setIsAwaitingTurn(true);
        setIsBotThinking(true); // Immediate feedback
        updateStatus("Processing...");
        startResponseTimeout();
      }
      stopRecordingUser();
    }
  }, [stopRecordingUser, isRecordingRef, speechDetectedRef, audioBufferRef, updateStatus, sendWsMessage, startResponseTimeout]);

  const sendTextMessage = useCallback((textOverride?: string, hideFromHistory: boolean = false) => {
    if (sendTextMessageImplementationRef.current) {
      sendTextMessageImplementationRef.current(textOverride, hideFromHistory);
    } else {
      console.warn("sendTextMessage called before initialization");
    }
  }, []);

  // --- REF FOR AUDIO CONTROL (Fixes Circular Dependency) ---
  const stopCurrentAudioRef = useRef<(() => void) | null>(null);

  const {
    activeBookingDetails,
    setActiveBookingDetails,
    setFormColor,
    setBookingStatus,
    setIsBookingModalOpen,
    bookingStatus,
    handleBookDoctor,
    handleFinalBooking,
    handleModalClose,
    isBookingModalOpen,
    formColor,
    hasSelectedDoctor,
    selectedDoctorName,
    selectionResetKey,
    resetBookingState,
    isBookingModalOpenRef,
    bookingStatusRef,
    unavailableSlots,
    setSelectedDoctorName
  } = useBooking({
    patientFormDataRef,
    selectedLanguage,
    sessionIdRef,
    playAudioChunk,
    updateError,
    updateStatus,
    isAudioReady,
    setIsAwaitingTurn,
    setIsBotThinking,
    sendTextMessage,
    setTranscriptionHistory,
    clinicDetails,
    onUserInteraction: () => { lastActivityTimeRef.current = Date.now(); },
    playAudioUrl,
    clearAudioQueue,
    stopCurrentAudioRef // Pass the ref, not the function
  });

  const startRecording = useCallback(async (isFreshStart: boolean = false, fromForm: boolean = false) => {
    if (!isOnline) { updateStatus("No internet connection."); return; }
    if (isBookingModalOpenRef.current) return;

    // FORCE STOP AUDIO: Enforce exclusivity. If mic starts, audio stops.
    clearAudioQueue();
    stopCurrentAudio(); // Stop HTML5 Audio
    isAudioPlayingRef.current = false;
    if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; }

    if (isFreshStart) {
      lastActivityTimeRef.current = Date.now();
      setIsUIInteractionActive(false);
      hasUserInteractedRef.current = true;
      isConversationActiveRef.current = true;
    }
    startRecordingSession();

    turnCompleteReceivedRef.current = false;
    isAudioPlayingRef.current = false;
    if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; }

    setIsBotThinking(false);
    isConversationActiveRef.current = true;
    updateStatus('Listening...');
    resetAudioReceivedFlag(); // Ensure fresh turn state
    setIsAwaitingTurn(false);
    lastTurnHadUI.current = false;
  }, [isOnline, updateStatus, startRecordingSession]);

  useEffect(() => { initializeAudio(); }, [initializeAudio]);

  useEffect(() => {
    startRecordingRef.current = startRecording;
    stopRecordingRef.current = stopRecording;
  }, [startRecording, stopRecording]);

  const updateUIMessage = useCallback((history: ChatMessage[], index: number, uiData: any): ChatMessage[] => {
    lastTurnHadUI.current = true;

    const msg = history[index];
    msg.uiComponent = uiData; // Set uiComponent for deduplication logic
    if (uiData.type === 'consultation_options' && uiData.options) {
      msg.consultationOptions = uiData.options;
      consultationTypesRef.current = uiData.options;
    } else if (uiData.type === 'clinic_options' && uiData.options) {
      msg.clinicOptions = uiData.options;
    } else if (uiData.type === 'slot_cards' && uiData.slots) {
      resetBookingState(); // Reset previous selections
      msg.slots = uiData.slots;
      slotsRef.current = uiData.slots;
    } else if (uiData.type === 'ask_location') {
      _getUserLocation(uiData.id);
    } else if (uiData.type === 'doctor_grid' && uiData.doctors) {
      resetBookingState(); // Reset previous selections
      msg.doctors = uiData.doctors;
    } else if (uiData.type === 'booking_confirmation' && uiData.details) {
      setActiveBookingDetails(uiData.details);
      // setFormColor('from-brand-start to-brand-end'); // Removed to persist theme

      // STOP AUDIO when opening booking modal (Fixes "AI speaking not interrupted")
      clearAudioQueue();
      stopCurrentAudioRef.current?.();

      setBookingStatus('idle');
      setIsBookingModalOpen(true);
    }
    return history;
  }, [_getUserLocation, setActiveBookingDetails, setFormColor, setBookingStatus, setIsBookingModalOpen, clearAudioQueue]);

  const {
    connect: connectToWebSocket,
    close: closeWebSocket,
    sendWsMessage: realSendWsMessage,
    isOnline: isWsOnline,
    isReconnecting,
    showNetworkBanner: wsShowNetworkBanner,
    responseTimeoutRef: wsResponseTimeoutRef,
    resetConnection,
    resetAudioReceivedFlag,
    stopCurrentAudio
  } = useSessionWebSocket({
    sessionIdRef,
    patientFormDataRef,
    transcriptionHistory,
    setTranscriptionHistory,
    isRecordingRef,
    stopRecording,
    startRecording: startRecordingSession,
    playAudioChunk,
    playAudioUrl,
    clearAudioQueue,
    setIsAwaitingTurn,
    setIsBotThinking,
    setIsUIInteractionActive,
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
    onBackendTurnComplete: handleBackendTurnComplete,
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
    isDeliberateCloseRef,
    isUIInteractionActiveRef
  });

  useEffect(() => { setIsOnline(isWsOnline); }, [isWsOnline]);
  useEffect(() => { setShowNetworkBanner(wsShowNetworkBanner); }, [wsShowNetworkBanner]);
  useEffect(() => { responseTimeoutRef.current = wsResponseTimeoutRef.current; }, [wsResponseTimeoutRef.current]);
  useEffect(() => { sendWsMessageRef.current = realSendWsMessage; }, [realSendWsMessage]);
  // UPDATE REF when hook returns new function
  useEffect(() => {
    stopCurrentAudioRef.current = stopCurrentAudio;
  }, [stopCurrentAudio]);

  useEffect(() => {
    sendTextMessageImplementationRef.current = (textOverride?: string, hideFromHistory: boolean = false) => {
      if (!isWsOnline) { updateStatus("No internet connection."); return; }
      lastActivityTimeRef.current = Date.now(); setIsUIInteractionActive(false); hasUserInteractedRef.current = true;
      if (isRecordingRef.current) stopRecording('user_stop');
      const text = textOverride || inputText.trim();
      if (!text || !isAudioReady) return;

      if (!hideFromHistory) {
        const newId = `user-${Date.now()}`;
        currentUserMessageIdRef.current = newId;
        setTranscriptionHistory(prev => [...prev, { id: newId, role: 'user', text, isPartial: false }]);
        if (!textOverride) setInputText('');
      }

      setIsAwaitingTurn(true);
      if (responseTimeoutRef.current) clearTimeout(responseTimeoutRef.current);
      responseTimeoutRef.current = setTimeout(handleResponseTimeout, TIMEOUTS.RESPONSE_MS);

      turnCompleteReceivedRef.current = false;
      isAudioPlayingRef.current = false;
      if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; }

      isConversationActiveRef.current = true;
      lastTurnHadUI.current = false;
      sendWsMessage({ mime_type: "text/plain", data: text, role: "user" });
    };
  }, [isWsOnline, inputText, isAudioReady, isRecordingRef, stopRecording, sendWsMessage, handleResponseTimeout, updateStatus]);

  useEffect(() => { isBookingModalOpenRef.current = isBookingModalOpen; }, [isBookingModalOpen]);
  useEffect(() => { bookingStatusRef.current = bookingStatus; }, [bookingStatus]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowNetworkBanner(true);
      setTimeout(() => setShowNetworkBanner(false), 5000);
      updateStatus("Internet Restored. Please click the mic or try again.");

      setTranscriptionHistory(prev => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg?.role === 'user') return prev.slice(0, -1);
        return prev;
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      setShowNetworkBanner(true);

      // OFFLINE BUFFERING: If recording, keep mic ON.
      if (isRecordingRef.current) {
        console.log("AppointmentScheduler: Offline event. Mic is ON. Continuing to record (Offline Mode).");
        updateStatus("Offline. Recording...");
      } else {
        updateStatus("No Internet Connection. Reconnecting...");
        setIsBotThinking(false);
        setIsAwaitingTurn(false);
        if (bookingStatusRef.current === 'loading') setBookingStatus('error');
        stopRecording('user_stop');
      }
    };

    if (!navigator.onLine) handleOffline();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
  }, [stopRecording, updateStatus]);

  useEffect(() => {
    const intervalId = setInterval(async () => {
      const result = await checkInternetConnectivity();
      if (!result.success && isOnline) {
        console.log("Polling detected offline state.");
        setIsOnline(false);
        setShowNetworkBanner(true);

        if (isRecordingRef.current) {
          updateStatus("Offline. Recording...");
        } else {
          updateStatus("No Internet Connection. Reconnecting...");
          stopRecording('user_stop');
        }
      } else if (result.success && !isOnline) {
        console.log("Polling detected online state.");
        setIsOnline(true);
        setShowNetworkBanner(true);
        setTimeout(() => setShowNetworkBanner(false), 5000);
        updateStatus("Internet Restored. Please click the mic or try again.");
      }
    }, 5000);
    return () => clearInterval(intervalId);
  }, [isOnline, checkInternetConnectivity, stopRecording, updateStatus]);

  useEffect(() => {
    if ((showIdentificationModal || isBookingModalOpen) && isRecordingRef.current) {
      stopRecording('user_stop');
    }
  }, [stopRecording, showIdentificationModal, isBookingModalOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    lastActivityTimeRef.current = Date.now();
    setInputText(e.target.value);
  };

  const resetSession = useCallback(async () => {
    isDeliberateCloseRef.current = true;
    isConversationActiveRef.current = false;
    stopRecording('user_stop');
    lastActivityTimeRef.current = Date.now();

    resetConnection();
    if (responseTimeoutRef.current) { clearTimeout(responseTimeoutRef.current); responseTimeoutRef.current = null; }
    cleanupAudioNodes();

    setIsCheckingConnectivity(false);
    setTranscriptionHistory([]);
    setInputText('');
    consultationTypesRef.current = [];
    slotsRef.current = [];
    currentModelMessageIdRef.current = null;
    currentUserMessageIdRef.current = null;
    setLastTurnUsage(null);
    setCumulativeCostINR(0);
    setCumulativeInputTokens(0);
    setCumulativeOutputTokens(0);
    setCumulativeTotalTokens(0);
    setPatientFormData({ name: '', dob: '', gender: '', email: '', phone: '', consent: false, contactType: 'phone' });
    resetBookingState();
    sessionIdRef.current = null;
    setIsAwaitingTurn(false);
    setIsBotThinking(false);
    sessionStorage.clear();
    setShowLanguageModal(true);
    setShowIdentificationModal(false);
    setIsUIInteractionActive(false);
    hasUserInteractedRef.current = false;
    setSelectedConsultationType("");
    updateStatus('Select a language to begin');
  }, [stopRecording, updateStatus, cleanupAudioNodes, resetConnection, resetBookingState]);

  useEffect(() => {
    const watchdogInterval = setInterval(() => {
      const isSessionActive = !!sessionIdRef.current && !showLanguageModal && !showIdentificationModal;
      if (!isSessionActive) return;
      const timeSinceLastActivity = Date.now() - lastActivityTimeRef.current;
      if (isRecordingRef.current && timeSinceLastActivity > AUDIO_CONFIG.MIC_AUTO_OFF_MS) {
        stopRecording('user_stop');
        updateStatus("Mic turned off due to silence.");
        return;
      }
      const isAiBusy = isBotThinking || isAwaitingTurn;
      if (!isRecordingRef.current && !isAiBusy && !isBookingModalOpen && timeSinceLastActivity > TIMEOUTS.SESSION_MS) {
        resetSession();
        return;
      }
    }, 1000);
    return () => clearInterval(watchdogInterval);
  }, [resetSession, stopRecording, updateStatus, showLanguageModal, isBotThinking, isAwaitingTurn, showIdentificationModal, isBookingModalOpen]);

  useEffect(() => {
    return () => {
      chatService.close();
      cleanupAudioNodes();
    };
  }, [cleanupAudioNodes]);

  const startAudioSession = useCallback(async (language: string) => {
    if (isCheckingConnectivity) return;
    logger.info(`AppointmentScheduler: startAudioSession called with language: ${language}`);
    lastActivityTimeRef.current = Date.now(); // Refresh activity timer on start


    try {
      updateStatus("Checking internet connection...");
      setIsCheckingConnectivity(true);
      const connectionStatus = await checkInternetConnectivity();

      if (!connectionStatus.success) {
        updateError("No internet connection.");
        logger.warn("AppointmentScheduler: Start session aborted (No Internet).");
        setIsCheckingConnectivity(false);
        setIsOnline(false);
        setShowNetworkBanner(true);
        return;
      }

      await resumeAudioContexts();
      updateStatus("Connecting...");

      if (!sessionIdRef.current) {
        sessionIdRef.current = Math.random().toString().substring(10);
        logger.info(`AppointmentScheduler: Created new Session ID: ${sessionIdRef.current}`);
      }
      isDeliberateCloseRef.current = false;
      retryCountRef.current = 0;

      try {
        let lat = undefined;
        let lng = undefined;

        // Check if location is already captured in form data
        if (patientFormDataRef.current.latitude && patientFormDataRef.current.longitude) {
          lat = patientFormDataRef.current.latitude;
          lng = patientFormDataRef.current.longitude;
          logger.info("AppointmentScheduler: Using cached/manual location for connection.", { lat, lng });
        } else {
          // Fallback to live location
          try {
            const position = await geolocationService.getCurrentPosition();
            lat = position.coords.latitude;
            lng = position.coords.longitude;
          } catch (e) {
            logger.warn("AppointmentScheduler: Geolocation fallback failed.", e);
          }
        }

        // Extract doctor_id from URL again to be safe/explicit, or pass it via state if we added it
        const searchParams = new URLSearchParams(window.location.search);
        const urlDoctorId = searchParams.get('doctor_id') || undefined;
        const urlClinicId = searchParams.get('clinic_id') || clinicDetails?.clinic_id;

        connectToWebSocket(
          sessionIdRef.current,
          language,
          ENV.WEBSOCKET_URL,
          lat,
          lng,
          clinicDetails?.clinic_name,
          clinicDetails?.clinic_phone_number,
          urlClinicId,
          urlDoctorId
        );
      } catch (geoError) {
        // ... (This catch might be redundant if I handle it inside, but keeping structure is safer for now, though I am preventing the crash above)
        // actually, I'll simplify the structure to avoid nested try-catch confusion
      }
      setIsUIInteractionActive(false);

    } catch (e) {
      updateError("Connection setup failed.");
      logger.error("AppointmentScheduler: Connection setup failed.", e);
      console.error(e);
    } finally {
      setIsCheckingConnectivity(false);
    }
  }, [isCheckingConnectivity, connectToWebSocket, updateStatus, updateError, resumeAudioContexts, clinicDetails]);

  const toggleRecording = useCallback((fromForm: boolean = false) => {
    lastActivityTimeRef.current = Date.now();
    logger.info(`AppointmentScheduler: toggleRecording called. fromForm=${fromForm}, currentRecording=${isRecording}`);

    if ((showIdentificationModal || isBookingModalOpen) && !fromForm) {
      logger.debug("AppointmentScheduler: toggleRecording ignored (modal open).");
      return;
    }

    // INTERRUPTION LOGIC: If AI is talking/thinking, clicking MIC should STOP AI and START LISTENING.
    if (isBotThinking || isAwaitingTurn || isAudioPlayingRef.current) {
      logger.info("AppointmentScheduler: Interrupting AI...");
      clearAudioQueue();
      isAudioPlayingRef.current = false;
      turnCompleteReceivedRef.current = true; // Pretend turn finished
      if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; }

      setIsBotThinking(false);
      setIsAwaitingTurn(false);
      // Fall through to startRecording below...
    }

    if (isRecording) {
      stopRecording('user_stop');
    } else {
      setInputText('');
      startRecording(true, fromForm);
    }
  }, [isRecording, startRecording, stopRecording, showIdentificationModal, isBookingModalOpen, isBotThinking, isAwaitingTurn, clearAudioQueue]);

  const handleLanguageSelect = useCallback((language: string) => {
    logger.info(`AppointmentScheduler: Language selected: ${language}`);
    lastActivityTimeRef.current = Date.now();
    initializeAudio();
    resumeAudioContexts();
    playAudioChunk(new ArrayBuffer(24000));
    setSelectedLanguage(language);
    setShowLanguageModal(false);
    setShowIdentificationModal(true);
  }, [initializeAudio, resumeAudioContexts, playAudioChunk]);

  const handleIdentificationComplete = useCallback((userData: UserIdentityData) => {
    const updatedData = {
      name: userData.name,
      dob: userData.dob,
      gender: userData.gender,
      email: userData.email,
      phone: userData.phone,
      contactType: userData.contactType,
      latitude: userData.latitude, // Added
      longitude: userData.longitude, // Added
      address: userData.address, // Added
      consent: true
    };
    patientFormDataRef.current = { ...patientFormDataRef.current, ...updatedData };
    setPatientFormData((prev: any) => ({ ...prev, ...updatedData }));
    logger.info("AppointmentScheduler: Identification complete. Starting session.");
    lastActivityTimeRef.current = Date.now(); // Refresh activity timer
    setShowIdentificationModal(false);
    startAudioSession(selectedLanguage);
  }, [selectedLanguage, startAudioSession]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
        if (viewport) viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
      }
    }, 100);
    return () => clearTimeout(timeoutId);
  }, [transcriptionHistory, isBotThinking]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      logger.info("AppointmentScheduler: User pressed Enter to send text.");
      sendTextMessage();
    }
  };

  const handleOptionClick = (option: string) => {
    setIsUIInteractionActive(false);
    if (option !== "In-Person" && option !== "Tele-Consultation") setSelectedConsultationType(option);
    sendTextMessage(option);
  };

  const handleSlotClick = (slot: any) => {
    logger.info("AppointmentScheduler: handleSlotClick triggered.", slot);

    // STOP AUDIO IMMEDIATELY (Fixes latency issue)
    clearAudioQueue();
    stopCurrentAudio();

    sendWsMessage({
      mime_type: "application/json",
      data: { name: "force_booking_confirmation", slot: slot }
    });
  };

  const showSendButton = inputText.trim() !== '';
  const statusMessage = isReconnecting ? status : awaitingLocationPermission ? 'Allow location access...' : error || status;
  const safeHistory = transcriptionHistory || [];

  // Robustly determine the last meaningful message for interaction enabling
  const validHistory = safeHistory.filter(m =>
    (m.text && m.text.trim()) ||
    (m.slots && m.slots.length > 0) ||
    (m.doctors && m.doctors.length > 0) ||
    (m.consultationOptions && m.consultationOptions.length > 0) ||
    (m.clinicOptions && m.clinicOptions.length > 0) ||
    m.uiComponent
  );
  const lastActiveMessageId = validHistory.length > 0 ? validHistory[validHistory.length - 1].id : null;

  const paymentConfirmationIndex = safeHistory.findIndex(m => m.isPaymentConfirmation);
  const messagesBeforePayment = (paymentConfirmationIndex === -1) ? transcriptionHistory : transcriptionHistory.slice(0, paymentConfirmationIndex);
  const messagesAfterPayment = (paymentConfirmationIndex === -1) ? [] : transcriptionHistory.slice(paymentConfirmationIndex);

  const handleStatusChange = () => {
    if (!isRecording) { startRecording(true); } else { stopRecording('user_stop'); }
    setInputFieldFocused(!inputFieldFocused);
  };

  // const handleMouseLeave = () => {
  //   if (isRecording) { stopRecording('user_stop'); }
  // };

  if (isClinicLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4 p-8 bg-white rounded-2xl shadow-sm border border-gray-100">
          <Loader2 className={cn("h-8 w-8 animate-spin",
            formColor.includes('orange') ? "text-orange-500" :
              formColor.includes('purple') ? "text-purple-500" :
                formColor.includes('green') ? "text-green-500" :
                  "text-[#08A9A2]"
          )} />
          <p className="text-sm font-medium text-gray-500">Loading Clinic Details...</p>
        </div>
      </div>
    );
  }

  if (clinicError) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-gray-50 p-6">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100 text-center">
          <div className="h-14 w-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-5">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Access Issue</h3>
          <p className="text-base text-gray-600 leading-relaxed mb-6">{clinicError}</p>
          <div className="pt-6 border-t border-gray-100">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Please Check Your Link or Contact Support</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#efeae2] relative overflow-hidden">
      <NetworkStatusBanner isOnline={isOnline} show={showNetworkBanner} />

      {/* --- 1. Language Modal --- */}
      {showLanguageModal && (
        <LanguageModal
          onLanguageSelect={handleLanguageSelect}
          allowedLanguages={allowedLanguages}
          title={appTitle}
          gradient={formColor}
          themeName={(() => {
            const match = formColor.match(/(?:from|to|via)-([a-z]+)-/);
            if (match) {
              // Capitalize first letter (e.g. "lime" -> "Lime")
              const extracted = match[1].charAt(0).toUpperCase() + match[1].slice(1);
              if (extracted === 'Brand') return 'Blue'; // Default brand colors are blue-ish
              return extracted;
            }
            // Fallback for hardcoded themes if extraction fails
            return Object.keys(COLOR_THEMES).find(key => COLOR_THEMES[key] === formColor) || 'Default';
          })()}
        />
      )}

      {/* --- 2. Identification Modal --- */}
      {showIdentificationModal && !showLanguageModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
          <IdentificationForm
            onComplete={handleIdentificationComplete}
            selectedLanguage={selectedLanguage}
            color={formColor}
            doctorName={selectedDoctorName}
            clinicName={clinicDetails?.clinic_name || 'Clinic'}
            contactMode={contactMode}
            askAddress={askAddress}
            playAudioUrl={playAudioUrl}
          />
        </div>
      )}

      {isBookingModalOpen && activeBookingDetails && (
        <BookingTicketModal
          details={activeBookingDetails}
          patientDetails={patientFormDataRef.current}
          onConfirm={handleFinalBooking}
          onCancel={handleModalClose}
          onDone={resetSession}
          status={bookingStatus}
          color={formColor}
          language={selectedLanguage}
        />
      )}

      <div className={cn("flex flex-col h-full", (showLanguageModal || showIdentificationModal || isBookingModalOpen) && "")}>
        {/* Header */}
        {/* Header */}
        <div className={cn("px-4 py-3 flex items-center gap-3 shadow-md bg-gradient-to-r", formColor)}>
          <>
            <button className="flex-shrink-0 active:opacity-80 transition-opacity">
              <div className="w-11 h-11 rounded-full bg-white p-1 border-2 border-white/30 overflow-hidden shadow-lg">
                <img src={`${ENV.BASE_PATH}/image/linqMDlogo.png`} className="w-full h-full object-contain" alt="LinQMD Logo" />
              </div>
            </button>
            <div className="flex-1 min-w-0">
              <div className="mb-0.5">
                <h1 className="text-white">{appTitle} Appointment</h1>
              </div>
              <p className="text-xs text-white/90">Your Medical Appointment</p>
            </div>
            <div className="relative" >
              <button className="p-1 -mr-1 active:opacity-70 transition-opacity" onClick={resetSession} title="End Session">
                <ArrowLeft className="w-5 h-5 text-white" />
              </button>
            </div>
          </>
        </div>

        <div className={'flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-[3fr_2fr]'}>
          <div className="flex flex-col border-r border-teal-500 overflow-auto">
            <ScrollArea className="flex-grow p-4" ref={scrollAreaRef}>
              <div className="flex flex-col gap-4">
                {(messagesBeforePayment || []).map((msg) => (
                  <MessageBubble key={msg.id} message={msg} isPartial={msg.isPartial} onOptionSelect={handleOptionClick} onSlotSelect={handleSlotClick} sendTextMessage={sendTextMessage} date={appointmentDate ? new Date(appointmentDate) : new Date()} doctorName={selectedDoctorName} onBookDoctor={handleBookDoctor} isSessionReady={isAudioReady} isBookingInProgress={hasSelectedDoctor} isInteractionDisabled={msg.id !== lastActiveMessageId || isBotThinking || isAwaitingTurn || !isOnline} resetKey={selectionResetKey} unavailableSlots={unavailableSlots} color={formColor} language={selectedLanguage} />
                ))}
              </div>
              {messagesAfterPayment.length > 0 && (
                <div className="flex flex-col gap-4 mt-4">
                  {messagesAfterPayment.map((msg) => (
                    <MessageBubble key={msg.id} message={msg} isPartial={msg.isPartial} onOptionSelect={handleOptionClick} onSlotSelect={handleSlotClick} sendTextMessage={sendTextMessage} date={appointmentDate ? new Date(appointmentDate) : new Date()} doctorName={selectedDoctorName} onBookDoctor={handleBookDoctor} isSessionReady={isAudioReady} isBookingInProgress={hasSelectedDoctor} isInteractionDisabled={msg.id !== lastActiveMessageId || isBotThinking || isAwaitingTurn || !isOnline} resetKey={selectionResetKey} unavailableSlots={unavailableSlots} color={formColor} language={selectedLanguage} />
                  ))}
                </div>
              )}
              {isBotThinking && <div className="flex items-center"><img src={`${ENV.BASE_PATH}/image/linqMDlogo.png`} className="w-16 h-16 object-contain thinking-logo" alt="Thinking" /><div className="dots"><span className="dot">.</span><span className="dot">.</span><span className="dot">.</span></div></div>}
            </ScrollArea>

            <div id="status" className="text-center px-4 py-2 text-sm text-slate-500 h-9 gap-6">
              {isBotThinking ? (
                <div className="flex justify-center items-center gap-2 font-semibold animate-pulse">
                  <Loader2 className={cn("h-3 w-3 animate-spin",
                    formColor.includes('orange') ? "text-orange-500" :
                      formColor.includes('purple') ? "text-purple-500" :
                        formColor.includes('green') ? "text-green-500" :
                          "text-brand-end"
                  )} />
                  <span className={cn("bg-gradient-to-r bg-clip-text text-transparent", formColor)}>Please wait, AI is processing...</span>
                </div>
              ) : (
                <div className="flex justify-center items-center" onClick={() => { if (!isRecording && inputFieldFocused) handleStatusChange(); }}>
                  {isAudioReady && isRecording && !showIdentificationModal && !isBookingModalOpen && <div className="w-5 h-5 bg-red-500 rounded-full animate-custom-ping" />}
                  {showIdentificationModal ? "Identification in progress..." : isBookingModalOpen ? "Confirm booking..." : statusMessage}
                </div>
              )}
            </div>

            <div className="p-2 bg-[#f0f0f0]">
              <div className="flex items-center gap-1">
                <div className="hidden sm:flex items-center px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-sm font-medium">{selectedLanguage}</div>
                <div className="flex items-center gap-3 w-full">
                  <div className="hidden md:flex flex-grow items-center gap-2">
                    <Input type="text" value={inputText} onChange={handleInputChange} onKeyDown={handleKeyDown} placeholder={(showIdentificationModal || isBookingModalOpen) ? "Complete the process..." : isRecording ? "Listening... (you can also type)" : (isAwaitingTurn || isBotThinking) ? "AI is speaking..." : "Type or click mic..."} disabled={!isAudioReady || showIdentificationModal || isBookingModalOpen || !isOnline || (!isRecording && (isBotThinking || isAwaitingTurn))} className="flex-grow text-gray-900" />
                    {showSendButton ? (
                      <Button size="icon" onClick={() => sendTextMessage()} disabled={!isAudioReady || showIdentificationModal || isBookingModalOpen || !isOnline || (!isRecording && (isBotThinking || isAwaitingTurn))} title="Send Message" className="bg-gradient-to-r from-brand-start to-brand-end text-white border-none hover:opacity-90"><Send className="h-5 w-5" /></Button>
                    ) : (
                      <div className={`block md:hidden ${(!isAudioReady || isReconnecting || isBotThinking || isAwaitingTurn || !isOnline) && "pointer-events-none cursor-default opacity-50"}`}>
                        <div className={`w-[45px] h-[45px] cursor-pointer relative transition-transform duration-300 transform ${(!isBotThinking && !showIdentificationModal && !isBookingModalOpen) && 'bounce-subtle'} hover:scale-110 active:scale-95 group animate-zoom z-10`} onClick={() => toggleRecording(false)}>
                          <span className={cn("absolute -inset-[0.2rem] rounded-full p-[1px] bg-gradient-to-r from-brand-start to-brand-end [mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] animate-gradient-spin", (showIdentificationModal || isBookingModalOpen) ? "opacity-30" : "opacity-100")}></span>
                          <div className={cn("absolute inset-[0.2px] rounded-full bg-white grid place-items-center shadow-inner transition-transform duration-300 hover:scale-105", (showIdentificationModal || isBookingModalOpen) ? "opacity-50 grayscale" : "")}>
                            <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" className="w-[20px] h-[20px] text-neutral-700 transition-colors duration-300 hover:text-[#1ABFD2]"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="md:hidden w-full bg-[#f0f0f0]" >
                    {isRecording && !showIdentificationModal && !isBookingModalOpen ? (
                      <div className="flex-grow text-gray-900"><VoiceWave isRecording={true} stopRecording={() => stopRecording('user_stop')} color={formColor} /></div>
                    ) : inputFieldFocused ? (
                      <Input type="text" value={inputText} onChange={handleInputChange} onKeyDown={handleKeyDown} placeholder={(showIdentificationModal || isBookingModalOpen) ? "Complete the process..." : isRecording ? "Listening..." : isAwaitingTurn || isBotThinking ? "AI is speaking..." : "Type or click mic..."} disabled={isRecording || !isAudioReady || isAwaitingTurn || isBotThinking || !isOnline} className={cn("flex-grow text-gray-900", isLargeFont ? "text-base" : "")} />
                    ) : (
                      <div className={`w-full${!isAudioReady || isRecording || isAwaitingTurn || isReconnecting || !isOnline ? "pointer-events-none cursor-default opacity-50" : ""} `}>
                        <div className=" relative">
                          <div className="flex items-end gap-1.5">
                            {/* Message Input */}
                            <div className="flex-1 bg-white rounded-full px-4 py-2.5 flex items-center gap-2 shadow-sm">
                              <Input type="text" value={inputText} onChange={handleInputChange} onKeyDown={handleKeyDown} placeholder={(showIdentificationModal || isBookingModalOpen) ? getText("completeProcess") : isRecording ? getText("listeningDots") : isAwaitingTurn || isBotThinking ? getText("aiIsSpeaking") : getText("typeOrClickMic")} disabled={isRecording || !isAudioReady || isAwaitingTurn || isBotThinking || !isOnline} className={cn("outline-none text-gray-900 placeholder-gray-500 px-0 py-0 h-5 bg-transparent disabled:cursor-not-allowed border-none focus:outline-none focus:ring-non", isLargeFont ? "text-base" : "text-sm")} />
                            </div>

                            {showSendButton ?
                              <button
                                onClick={() => sendTextMessage()} disabled={!isAudioReady || showIdentificationModal || isBookingModalOpen || !isOnline || (!isRecording && (isBotThinking || isAwaitingTurn))}
                                className={cn("p-2.5 text-white rounded-full active:opacity-90 transition-opacity disabled:opacity-50 flex-shrink-0 shadow-sm", `bg-gradient-to-r ${formColor}`)}
                              >
                                <Send className="h-5 w-5" />
                              </button>
                              : <button
                                onClick={() => startRecording(true, false)} disabled={!isAudioReady || showIdentificationModal || isBookingModalOpen || !isOnline || (!isRecording && (isBotThinking || isAwaitingTurn))}
                                className={cn("p-2.5 text-white rounded-full active:opacity-90 transition-opacity disabled:opacity-50 flex-shrink-0 shadow-sm", `bg-gradient-to-r ${formColor}`)}
                              >
                                <Mic className="w-5 h-5" />
                              </button>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="hidden md:flex flex-col items-center justify-center p-8 h-full border-s border-[#cdcdcd]">
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="mic-area-bg pointer-events-none"><div className="swirl swirl-blue"></div><div className="swirl swirl-white"></div><div className="particles"></div></div>
              <div className="relative z-10 flex flex-col items-center justify-center h-full max-h-[85%] max-w-[75%] mx-auto">
                <h1 className={cn(`text-3xl font-semibold mb-4 text-transparent bg-clip-text bg-gradient-to-r`, formColor)}>{isRecording && !showIdentificationModal && !isBookingModalOpen ? getText('voiceAnalysis') : getText('startVoiceChat')}</h1>
                <p className={cn("text-gray-500 text-center mb-8 px-4 mb-0", isLargeFont ? "text-base font-medium" : "text-sm")}>{isRecording && !showIdentificationModal && !isBookingModalOpen ? getText('speakClearly') : getText('describeSymptoms')}</p>
                {isRecording && !showIdentificationModal && !isBookingModalOpen ? (
                  <div className="relative w-[500px] mx-auto my-auto"><VoiceWave isRecording={isRecording} stopRecording={() => stopRecording('user_stop')} color={formColor} /><span className="flex text-base justify-center font-bold text-neutral-500">{getText('listening')}<span className="ml-1 flex space-x-1"><span className="animate-bounce-dot">.</span><span className="animate-bounce-dot animation-delay-200">.</span><span className="animate-bounce-dot animation-delay-400">.</span><span className="animate-bounce-dot animation-delay-600">.</span></span></span></div>
                ) : (
                  <div className={cn("relative w-[200px] h-[200px] mx-auto my-auto group transition-all duration-300", (!isAudioReady || isReconnecting || showIdentificationModal || isBookingModalOpen || isBotThinking || isAwaitingTurn || !isOnline) && "pointer-events-none cursor-default opacity-50 grayscale")}>
                    <span className={cn("absolute -inset-[0.02rem] rounded-full p-[1px] bg-gradient-to-r [mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] transition-all duration-300", formColor, (!showIdentificationModal && !isBookingModalOpen) && "group-hover:scale-110 group-hover:shadow-[0_0_40px_10px_rgba(255,255,255,0.3)] animate-gradient-spin")}></span>
                    {/* Dynamic shadow and text color based on formColor interpolation is tricky without mapping. 
                         However, we can simplify the hover effect to use the gradient directly by using background-clip on the icon wrapper? No.
                         Let's use a mapping for the most common colors requested (Orange/Blue).
                     */}
                    <div className={cn("absolute inset-[10px] rounded-full bg-white flex flex-col items-center justify-center cursor-pointer shadow-inner transition-transform duration-300",
                      formColor.includes('orange') ? "shadow-[0_0_200px_15px_rgba(249,115,22,0.4)] group-hover:shadow-[0_0_50px_10px_rgba(249,115,22,0.5)]" :
                        formColor.includes('purple') ? "shadow-[0_0_200px_15px_rgba(168,85,247,0.4)] group-hover:shadow-[0_0_50px_10px_rgba(168,85,247,0.5)]" :
                          formColor.includes('green') ? "shadow-[0_0_200px_15px_rgba(34,197,94,0.4)] group-hover:shadow-[0_0_50px_10px_rgba(34,197,94,0.5)]" :
                            "shadow-[0_0_200px_15px_rgba(8,169,162,0.4)] group-hover:shadow-[0_0_50px_10px_rgba(8,169,162,0.5)]",
                      (!showIdentificationModal && !isBookingModalOpen) && "group-hover:scale-105"
                    )} onClick={() => startRecording(true, false)}>
                      <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"
                        className={cn("w-[40px] h-[40px] text-neutral-700 mb-2 cursor-pointer transition-colors duration-300",
                          (!showIdentificationModal && !isBookingModalOpen) && (
                            formColor.includes('orange') ? "group-hover:text-orange-500" :
                              formColor.includes('purple') ? "group-hover:text-purple-500" :
                                formColor.includes('green') ? "group-hover:text-green-500" :
                                  "group-hover:text-[#1ABFD2]"
                          ))}
                      ><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                      <span className={cn("text-center font-bold text-neutral-500 transition-opacity duration-300 group-hover:opacity-80 px-2 leading-tight", isLargeFont ? "text-base" : "text-sm")}>{getText('tapToSpeak')}</span>
                    </div>
                  </div>
                )}
                {isRecording && !showIdentificationModal && !isBookingModalOpen && (
                  <p className="mt-[70px] text-sm text-gray-600 text-center font-medium cursor-pointer" onClick={() => stopRecording('user_stop')}>{getText('tapToStop')}</p>
                )}
              </div>
            </div>
            <div className={`flex justify-center space-x-4 mt-8 ${!isAudioReady || isReconnecting || isRecording ? 'pointer-events-none cursor-default opacity-50' : ''}`}>
              <Button variant="teal" size="lg" onClick={resetSession} title="Reset Session" className={cn("text-white flex items-center transition-all duration-300 bg-gradient-to-r relative overflow-hidden hover:scale-105 hover:bg-gradient-to-r hover:shadow-xl hover:shadow-indigo-400/70 group", formColor)}>
                <RotateCcw className="h-5 w-5 mr-2 transform transition-transform duration-300 group-hover:rotate-180" />
                {getText('endSession')}
                <span className={cn("absolute inset-0 bg-gradient-to-r opacity-0 transition-all duration-300 group-hover:opacity-30", formColor)}></span>
              </Button>
            </div>
          </div>
        </div>

      </div>
    </div >
  );
}