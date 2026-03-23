'use client';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Mic, Send, RotateCcw, Wifi, WifiOff, Keyboard, CalendarCheck, Clock, User, MapPin, Hospital, CalendarDays, CheckCircle2, Loader2, AlertCircle, Smartphone, Mail, X, MoreVertical, Image, Plus, Video, FileText, ClipboardList, Stethoscope, Pill } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { ScrollArea } from '../components/ui/scroll-area';
import { arrayBufferToBase64, base64ToArray, convertFloat32ToPCM } from '../services/audioService';
import { cn } from '../lib/utils';
import { clinicRepository } from '../repositories/clinicRepository';

import { chatService } from '../services/chatService';
import { networkService } from '../services/networkService';
import { geolocationService } from '../services/geolocationService';
import { THEME_VARIANTS, ENV, API_ENDPOINTS } from "../domain/constants";

import { useAudioSession } from '../hooks/useAudioSession';
import { useSessionWebSocket } from '../hooks/useSessionWebSocket';
import logger from '../lib/logger';

// --- COMPONENT IMPORTS ---
import "../components/ui/embla.css";


import VoiceWave from './ui/voice_icons';
import FeedbackModal from './ui/feedback';
import { ChatMessage, ClinicDetails, TokenUsage } from '../domain/types';

import { LanguageModal } from './ui/LanguageModal';
import { MessageBubble } from './ui/MessageBubble';
import { getRandomColor, languageData, LANGUAGE_ISO_MAP } from '../domain/constants';

import UploadPanel from './ui/UploadPanel';

// --- Constants ---
const SILENCE_THRESHOLD_MS = 2000; // 2 seconds (Enabled VAD)
const SILENCE_AMPLITUDE_THRESHOLD = 0.01;
const WEBSOCKET_URL_BASE = ENV.WEBSOCKET_URL;
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// --- TIMEOUT CONSTANTS ---
const MIC_AUTO_OFF_MS = 3600000; // Disabled
const SESSION_TIMEOUT_MS = 300000; // Increased to 5 mins
const RESPONSE_TIMEOUT_MS = 20000; // Updated from 3000ms to 20000ms to match voice timeout
const MIN_SPEECH_DURATION_MS = 500;

// --- Language Data ---

// --- Cost Calculation ---
const calculateTurnCost = (usage: TokenUsage | null): number => {
    if (!usage) return 0;
    const USD_TO_INR_RATE = 88;
    const prices = {
        INPUT_TEXT: 0.35 * USD_TO_INR_RATE,
        INPUT_AUDIO: 2.10 * USD_TO_INR_RATE,
        OUTPUT_TEXT: 1.50 * USD_TO_INR_RATE,
        OUTPUT_AUDIO: 8.50 * USD_TO_INR_RATE,
    };
    let turnCost = 0;
    for (const detail of (usage.promptTokensDetails || [])) {
        const tokenCount = detail.tokenCount ?? 0;
        const modalityKey = `INPUT_${detail.modality.toUpperCase()}` as keyof typeof prices;
        if (prices[modalityKey]) turnCost += (tokenCount / 1_000_000) * prices[modalityKey];
    }
    for (const detail of (usage.responseTokensDetails || [])) {
        const tokenCount = detail.tokenCount ?? 0;
        const modalityKey = `OUTPUT_${detail.modality.toUpperCase()}` as keyof typeof prices;
        if (prices[modalityKey]) turnCost += (tokenCount / 1_000_000) * prices[modalityKey];
    }
    return turnCost;
};


// --- Network Status Banner Component ---
function NetworkStatusBanner({ isOnline, show }: { isOnline: boolean, show: boolean }) {
    if (!show) return null;
    return (
        <div className={cn(
            "absolute top-0 left-0 right-0 z-[60] flex items-center justify-center p-2 text-sm font-bold shadow-md transition-all duration-500 transform translate-y-0",
            isOnline ? "bg-green-500 text-white" : "bg-red-500 text-white"
        )}>
            {isOnline ? (
                <span className="flex items-center gap-2"><Wifi className="h-4 w-4" /> Internet Restored. Please click the mic or try again.</span>
            ) : (
                <span className="flex items-center gap-2"><WifiOff className="h-4 w-4" /> No Internet Connection. Reconnecting...</span>
            )}
        </div>
    );
}




// --- CLINIC DETAILS INTERFACE ---
interface AppointmentResponse {
    status_code: number;
    msg: string;
    data?: any;
}

export function ConsultationScheduler() {
    // --- STATE: Appointment Loading ---
    const [appointmentId, setAppointmentId] = useState<string | null>(null);
    const [isAppointmentLoading, setIsAppointmentLoading] = useState(true);
    const [appointmentError, setAppointmentError] = useState<string | null>(null);

    // --- EXISTING STATE ---
    const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(true);
    const [language, setLanguage] = useState<string | null>(null);

    const [availableLanguages, setAvailableLanguages] = useState<string[]>([]);

    const [activeGradient, setActiveGradient] = useState<string>("from-teal-500 to-emerald-600");
    const [symptomCollectorsData, setSymptomCollectorsData] = useState<any[]>([]); // NEW STATE for Media Sync
    const [dynamicClinicName, setDynamicClinicName] = useState<string>("Medical Assistant");

    // Update Appointment Info Fetcher
    useEffect(() => {
        const fetchAppointmentDetails = async () => {
            try {
                const searchParams = new URLSearchParams(window.location.search);
                let appId = searchParams.get('appointment_id');
                // Support legacy clinic_id if appointment_id is missing?
                // User said "remove clinic_id", so we prioritize appointment_id.

                // --- DECODE BASE64 CONFIG ---
                const configParam = searchParams.get('config');
                let decodedConfig: any = {};
                if (configParam) {
                    try {
                        const jsonStr = atob(configParam);
                        decodedConfig = JSON.parse(jsonStr);
                        logger.info("Decoded URL Config:", decodedConfig);
                    } catch (e) {
                        logger.error("Failed to decode config param", e);
                    }
                }

                // Merge Config (Config takes precedence if present, otherwise direct params)
                // Actually, usually URL params > Config > Defaults.
                // But let's assume Config is the primary source if used.
                appId = appId || decodedConfig.appointment_id || decodedConfig.clinic_id;

                // Gradient Handling
                const configGradient = decodedConfig.gradient;
                const urlGradient = searchParams.get('gradient');
                const targetGradient = urlGradient || configGradient;
                if (targetGradient) {
                    setActiveGradient(targetGradient);
                }

                // Language Handling
                // Priority: 1. URL 'languages' (CSV) 2. Config 'languages' (Array)
                const urlLanguagesStr = searchParams.get('languages');
                let targetLanguages: string[] = [];

                if (urlLanguagesStr) {
                    targetLanguages = urlLanguagesStr.split(',').map(s => s.trim()).filter(Boolean);
                } else if (decodedConfig.languages && Array.isArray(decodedConfig.languages)) {
                    targetLanguages = decodedConfig.languages;
                }

                if (targetLanguages.length > 0) {
                    setAvailableLanguages(targetLanguages);
                    // Auto-select the first one as default if needed, BUT user wants selection modal restricted
                    // So we might still show modal?
                    // If we want "whichever language i select, that language should be visible", usually implies single selection.
                    // But user said "in url if i want to give multiple language, only those language should be displayed".
                    // This implies showing the modal with the restricted list.
                    // IMPORTANT: If 'language' (singular) param is ALSO present, we might suppress modal?
                    // Let's keep modal open but restricted if multiple are passed.
                    // If 'language' param is passed, we select it.
                }

                const urlLanguage = searchParams.get('language');
                if (urlLanguage) {
                    setSelectedLanguage(urlLanguage);
                    // If a specific language is pre-selected via URL, maybe close modal?
                    // But if 'languages' list is passed, user might want to switch.
                    // We'll keep default behavior: Modal handles selection.
                } else if (targetLanguages.length > 0) {
                    // Default to first in list strictly?
                    setSelectedLanguage(targetLanguages[0]);
                }

                // Extract AI Config Params (Merge URL & Config)
                aiConfigRef.current = {
                    ai_mode: searchParams.get('ai_mode') || decodedConfig.ai_mode,
                    model_intelligence: searchParams.get('model_intelligence') || decodedConfig.model_intelligence,
                    voice_gender: searchParams.get('voice_gender') || decodedConfig.voice_gender,
                    voice_quality: searchParams.get('voice_quality') || decodedConfig.voice_quality,
                    stt_model: searchParams.get('stt_model') || decodedConfig.stt_model,
                    language_codes: searchParams.get('language_codes') || (Array.isArray(decodedConfig.language_codes) ? decodedConfig.language_codes.join(',') : decodedConfig.language_codes),
                    llm_model: searchParams.get('llm_model') || decodedConfig.llm_model
                };

                if (!appId) {
                    // Start without appointment check if not present? 
                    // User requirement: "in url i don't want clinic_id as a argument, i want you to appointment_id as argument"
                    setAppointmentError("No appointment_id found in URL.");
                    setIsAppointmentLoading(false);
                    return;
                }

                const endpoint = `${API_BASE_URL}${API_ENDPOINTS.APPOINTMENT_DATA}/${appId}`;

                const response = await fetch(endpoint, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                    }
                });

                const data: AppointmentResponse = await response.json();
                logger.info("Appointment Data Fetch Result:", data);

                if (data.status_code === 200 && data.msg === "Appointment retrieved successfully") {
                    setAppointmentId(appId);
                    setIsAppointmentLoading(false);
                    logger.info(`Appointment Verified: ${appId}`);

                    // Fetch clinic doctors using the clinic_id from the appointment data
                    const fetchedClinicId = data.data?.clinic_id;
                    if (data.data?.doctor_name) {
                        setDynamicClinicName(data.data.doctor_name);
                    }

                    if (fetchedClinicId) {
                        fetchClinicDoctorsData(fetchedClinicId);
                    } else {
                        logger.warn("No clinic_id found in appointment response");
                    }
                } else {
                    setAppointmentError("You have not booked the appointment, please contact the clinic.");
                    setIsAppointmentLoading(false);
                }

            } catch (err) {
                setAppointmentError("Unable to verify appointment. Please contact admin.");
                setIsAppointmentLoading(false);
                logger.error("Appointment Fetch Error", err);
            }
        };

        const fetchClinicDoctorsData = async (clinicId: string) => {
            try {
                const clinicIdStr = String(clinicId);
                const formattedClinicId = clinicIdStr.startsWith('CID_') ? clinicIdStr : `CID_${clinicIdStr}`;
                const endpoint = `${ENV.BASE_PATH}/api/clinic/${formattedClinicId}/doctors`;

                const response = await fetch(endpoint, {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": process.env.NEXT_PUBLIC_API_AUTHORIZATION_TOKEN || "Bearer aimr_oauth2_secret_token_12345"
                    }
                });

                const data = await response.json();
                console.log("LOG [consultation-scheduler]: RAW DOCTORS API RESPONSE START");
                console.log(JSON.stringify(data, null, 2));
                console.log("LOG [consultation-scheduler]: RAW DOCTORS API RESPONSE END");

                logger.info("Clinic Doctors Fetch Result:", data);

                let collectors: any[] = [];

                // Extract symptom_collectors from the doctors array
                const doctors = data?.data?.doctors;
                if (Array.isArray(doctors)) {
                    for (const doc of doctors) {
                        if (doc.symptom_collectors && Array.isArray(doc.symptom_collectors) && doc.symptom_collectors.length > 0) {
                            collectors = doc.symptom_collectors;
                            break; // Take the first doctor that has symptom collectors
                        }
                    }
                }

                if (collectors && collectors.length > 0) {
                    console.log(`LOG [consultation-scheduler]: Found ${collectors.length} symptom collectors.`);
                    setSymptomCollectorsData(collectors);
                } else {
                    console.warn("LOG [consultation-scheduler]: COULD NOT find any populated symptom_collectors in the doctors array!");
                    setSymptomCollectorsData([]);
                }
            } catch (err) {
                console.error("LOG [consultation-scheduler]: Clinic Doctors Fetch Error", err);
                logger.error("Clinic Doctors Fetch Error", err);
            }
        };

        fetchAppointmentDetails();
    }, []);



    // Main Component Logic Continues...
    // Main Component Logic Continues...
    const [inputText, setInputText] = useState('');
    const [status, setStatus] = useState("Click microphone to speak");
    const [error, setError] = useState<string | null>(null);
    const [transcriptionHistory, setTranscriptionHistory] = useState<ChatMessage[]>([]);
    const [awaitingLocationPermission, setAwaitingLocationPermission] = useState(false);
    const [appointmentDate, setAppointmentDate] = useState<string>("");

    // --- POST-CONSULTATION STATE ---
    const [isConsultationEnded, setIsConsultationEnded] = useState(false);
    const [isGeneratingSummary, setIsGeneratingSummary] = useState(false); // NEW STATE
    const [isSendingDetails, setIsSendingDetails] = useState(false); // NEW STATE
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false); // NEW STATE for Upload Modal

    // Aggressively disable microphone if the upload modal is ever open
    useEffect(() => {
        if (isUploadModalOpen) {
            console.log("LOG [consultation-scheduler]: Upload Modal Open. Forcing Mic OFF.");
            if (stopRecordingRef.current) {
                stopRecordingRef.current('user_stop');
            }
        }
    }, [isUploadModalOpen]);

    const [latestSummary, setLatestSummary] = useState<any>(null); // NEW STATE FOR SUMMARY
    const [uploadedReportAnalysis, setUploadedReportAnalysis] = useState<any[]>([]);
    const uploadedReportAnalysisRef = useRef<any[]>([]);
    useEffect(() => { uploadedReportAnalysisRef.current = uploadedReportAnalysis; }, [uploadedReportAnalysis]);
    useEffect(() => { if (isUploadModalOpen) setUploadedReportAnalysis([]); }, [isUploadModalOpen]);
    const [isReportProcessing, setIsReportProcessing] = useState(false);
    const [showNoReplyMessage, setShowNoReplyMessage] = useState(false); // NEW STATE: No Reply Message
    const [showVideoIntro, setShowVideoIntro] = useState(false); // NEW STATE: Video Intro
    const videoRef = useRef<HTMLVideoElement>(null); // Video Ref
    const audioIntroRef = useRef<HTMLAudioElement>(null); // NEW: Audio Ref for Sync
    const router = useRouter();

    // REMOVED: const [showuploadpanel, setshowUploadPanal] = useState(false); // Old manual panel state

    // handleConsultationDone calls resetSession which is stable.
    // Checking handleConsultationDone definition... it's defined later. UseEffect needs to be placed AFTER it or logic moved properly.
    // OR I can just put this useEffect near handleConsultationDone.
    // Let's just define state here and move the effect down. I will define state here.

    // --- Dynamic Clinic Name ---
    // Replaced by derived state from clinicDetails
    // const [dynamicClinicName, setDynamicClinicName] = useState<string>("");

    const aiConfigRef = useRef<{
        ai_mode: string | null;
        model_intelligence: string | null;
        voice_gender: string | null;
        voice_quality: string | null;
        stt_model?: string | null;
        language_codes?: string | null;
        llm_model?: string | null;
    }>({ ai_mode: null, model_intelligence: null, voice_gender: null, voice_quality: null, stt_model: null, language_codes: null, llm_model: null });

    // --- MODAL STATES ---
    const [showLanguageModal, setShowLanguageModal] = useState(true);

    // --- IDENTIFICATION MODAL STATE ---
    const [showIdentificationModal, setShowIdentificationModal] = useState(false); // Deprecated, kept false

    // --- CORE STATE (RESTORED) ---
    const [isAwaitingTurn, setIsAwaitingTurn] = useState(false);
    const [selectedLanguage, setSelectedLanguage] = useState<string>('English');




    // --- BOOKING MODAL STATE (Replaced by hook) ---
    // const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    // const isBookingModalOpenRef = useRef(false);
    // const [activeBookingDetails, setActiveBookingDetails] = useState<any>(null);

    // --- RESET SELECTION KEY (To clear slots on cancel) ---
    // const [selectionResetKey, setSelectionResetKey] = useState(0);



    // --- UI INTERACTION STATE ---
    const [isUIInteractionActive, setIsUIInteractionActive] = useState(false);
    const isUIInteractionActiveRef = useRef(false);
    const hasReceivedResponseRef = useRef(false);

    // --- PENDING UPLOADS STATE ---
    const [pendingFiles, setPendingFiles] = useState<File[]>([]);

    const analyzeReport = async (file: File) => {
        setIsReportProcessing(true);
        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.REPORTS_ANALYZE}`, {
                method: "POST",
                body: formData,
            });
            const data = await response.json();
            if (data.status === "success" && data.analysis) {
                console.log("[DEBUG] analyzeReport success:", data.analysis);
                const analysisWithMeta = data.analysis.map((item: any) => ({ ...item, sourceFile: file.name }));
                setUploadedReportAnalysis(prev => {
                    const newState = [...prev, ...analysisWithMeta];
                    console.log("[DEBUG] New uploadedReportAnalysis state:", newState);
                    return newState;
                });
            } else {
                console.warn("[DEBUG] analyzeReport returned no analysis:", data);
            }
        } catch (error) {
            console.error("Report Analysis Failed", error);
        } finally {
            setIsReportProcessing(false);
        }
    };

    const handleFilesSelected = (files: File[]) => {
        console.log("[DEBUG] handleFilesSelected:", files);
        setPendingFiles(prev => {
            const newFiles = [...prev, ...files];
            // Remove duplicates based on name/size/lastModified to prevent re-uploading same file
            const uniqueFiles = newFiles.reduce((acc: File[], current) => {
                const x = acc.find(item => item.name === current.name && item.size === current.size);
                if (!x) {
                    return acc.concat([current]);
                } else {
                    return acc;
                }
            }, []);
            return uniqueFiles;
        });
        // files.forEach(f => analyzeReport(f)); // <--- REMOVED: Now done via WS after upload
    };



    const handleRemoveFile = (index: number) => {
        setPendingFiles(prev => prev.filter((_, i) => i !== index));
    };

    // --- HAS USER INTERACTED? ---
    const hasUserInteractedRef = useRef(false);

    // --- Mobile Keyboard State ---
    const [inputFieldFocused, setInputFieldFocused] = useState(false);

    // --- Network State ---
    // --- Verify Active File ---
    console.log("ConsultationScheduler: Rendering (Green Fix Applied)");

    const [isOnline, setIsOnline] = useState(true);
    const [showNetworkBanner, setShowNetworkBanner] = useState(false);

    // --- Captured Data ---
    const [selectedConsultationType, setSelectedConsultationType] = useState<string>("");

    const [patientFormData, setPatientFormData] = useState<any>({
        name: '',
        dob: '',
        gender: '',
        email: '',
        phone: '',
        consent: false,
        contactType: 'phone',
    });
    const patientFormDataRef = useRef(patientFormData);

    // const [formColor, setFormColor] = useState(getRandomColor()); // Replaced by hook

    const [lastTurnUsage, setLastTurnUsage] = useState<TokenUsage | null>(null);
    const [cumulativeCostINR, setCumulativeCostINR] = useState(0);
    const [cumulativeInputTokens, setCumulativeInputTokens] = useState(0);
    const [cumulativeOutputTokens, setCumulativeOutputTokens] = useState(0);
    const [cumulativeTotalTokens, setCumulativeTotalTokens] = useState(0);
    const [isCheckingConnectivity, setIsCheckingConnectivity] = useState(false);

    // Audio Refs (Partial replace)
    // Removed direct audio refs managed by useAudioSession
    const responseTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // --- REFS FOR RECONNECTION & LOOP ---
    const sessionIdRef = useRef<string | null>(null);
    const retryCountRef = useRef(0);
    const isDeliberateCloseRef = useRef(false);
    const isConversationActiveRef = useRef(false);
    // REMOVED DUPLICATE: hasUserInteractedRef already exists
    const lastActionTypeRef = useRef<'voice' | 'text' | 'none'>('none'); // NEW: Track action type

    const [isBotThinking, setIsBotThinking] = useState(true);

    // --- ACTIVITY TRACKER REF ---
    const lastActivityTimeRef = useRef<number>(Date.now());
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    // --- MISSING REFS RESTORED ---

    const currentModelMessageIdRef = useRef<string | null>(null);
    const currentUserMessageIdRef = useRef<string | null>(null);


    // --- Fetch Clinic Name & Cleanup ---
    useEffect(() => {
        const initializeComponent = async () => {
            // 1. Fetch Clinic Info - REPLACED by Dynamic URL Logic
            // (Removed legacy clinicRepository call)

            // 2. Cleanup Pending Sessions (Fire and forget)
            try {
                fetch(`${API_BASE_URL}${API_ENDPOINTS.CLEANUP_SESSIONS}`, { method: 'POST' })
                    .then(res => res.json())
                    .then(res => logger.info("Cleanup initiated:", res))
                    .catch(err => logger.warn("Cleanup failed:", err));
            } catch (e) {
                console.warn("Cleanup trigger error:", e);
            }
        };
        initializeComponent();
    }, []);

    // --- SYNC REFS ---

    useEffect(() => { patientFormDataRef.current = patientFormData; }, [patientFormData]);
    // useEffect(() => {bookingStatusRef.current = bookingStatus; }, [bookingStatus]); // Handled in hook
    useEffect(() => { isUIInteractionActiveRef.current = isUIInteractionActive; }, [isUIInteractionActive]);

    // --- Browser Network Listeners (UPDATED) ---
    const checkInternetConnectivity = async (): Promise<{ success: boolean; reason: string }> => {
        return networkService.checkConnectivity();
    };


    // --- STABLE UPDATE FUNCTIONS ---
    const updateStatus = useCallback((msg: string) => { setStatus(msg); setError(''); }, []);
    const updateError = useCallback((msg: string) => { console.error(`[ERROR] ${msg}`); setError(msg); setStatus(''); }, []);

    // --- FAILSAFE TIMEOUT ---
    const handleResponseTimeout = useCallback(() => {
        logger.warn("AppointmentScheduler: Response timeout triggered.");
        console.warn("Response timeout: AI did not respond in time.");
        // Force re-enable UI if AI hangs
        setIsAwaitingTurn(false);
        setIsBotThinking(false);
        setIsUIInteractionActive(false);

        updateStatus("No response. Tap mic to try again.");

        // BUG FIX: Only show "I didn't catch that" if the timeout happened during a VOICE turn.
        if (lastActionTypeRef.current === 'voice') {
            setShowNoReplyMessage(true);
        } else {
            console.log(`[ConsultationScheduler] Response timeout for ${lastActionTypeRef.current}. Suppressing 'I didn't catch that'.`);
            setShowNoReplyMessage(false);
        }

        if (isRecordingRef.current) stopRecording('user_stop');
    }, [updateStatus]);

    const startResponseTimeout = useCallback(() => {
        if (responseTimeoutRef.current) clearTimeout(responseTimeoutRef.current);
        responseTimeoutRef.current = setTimeout(handleResponseTimeout, RESPONSE_TIMEOUT_MS);
    }, [handleResponseTimeout]);

    // --- PROXY FOR WS MESSAGE (To solve circular ref with stopRecording) ---
    const sendWsMessageRef = useRef<any>(null);
    const sendWsMessage = useCallback(async (message: object, retries = 2, showThinking = true): Promise<boolean> => {
        if (sendWsMessageRef.current) {
            return sendWsMessageRef.current(message, retries, showThinking);
        }
        console.warn("sendWsMessage called before WebSocket initialization");
        return false;
    }, []);







    const _getUserLocation = useCallback(async (tool_id: string) => {
        logger.info("AppointmentScheduler: Requesting user location...");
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




    // --- TRACK IF TURN HAD UI ---
    const lastTurnHadUI = useRef(false);

    // --- COORDINATION REFS ---
    const turnCompleteReceivedRef = useRef(false);
    const isAudioPlayingRef = useRef(false); // Tracks if audio is currently playing in worklet
    const finishTurnTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // --- NEW: SILENCE RESTART REFS ---
    const silenceRestartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // --- AUDIO LOGIC via HOOK ---
    // --- DEFINED EARLY TO AVOID REFERENCE ERRORS ---
    const startRecordingRef = useRef<any>(null);
    const stopRecordingRef = useRef<any>(null);



    // UPLOAD panel
    const [showuploadpanel, setshowUploadPanal] = useState(false);

    const handleSendBufferedAudio = useCallback((chunk: Uint8Array[]) => {
        if (chunk.length === 0) return;
        let totalLength = 0;
        for (const c of chunk) totalLength += c.length;
        let combinedBuffer = new Uint8Array(totalLength);
        let offset = 0;
        for (const c of chunk) { combinedBuffer.set(c, offset); offset += c.length; }

        sendWsMessage({ mime_type: "audio/pcm", data: arrayBufferToBase64(combinedBuffer.buffer), turn_complete: false }, 2, false);
    }, [sendWsMessage]);

    // --- EXECUTE FINISH TURN (Unlocks UI/Mic) ---
    const executeFinishTurn = useCallback(() => {
        // Safety: If turnCompleteReceivedRef is false (reset by user action), abort.
        if (!turnCompleteReceivedRef.current) {
            console.log("executeFinishTurn aborted (Ref reset by user action).");
            return;
        }

        // Safety: If audio IS playing -> Wait for playback complete (do nothing here).
        // This handles race conditions where audio started late (during the 2s timeout).
        if (isAudioPlayingRef.current) {
            console.log("executeFinishTurn aborted (Audio is still playing).");
            return;
        }

        lastActivityTimeRef.current = Date.now();
        setIsAwaitingTurn(false);

        // Check if we should auto-start the microphone
        const shouldAutoStart = isConversationActiveRef.current &&
            !isUIInteractionActiveRef.current &&
            hasUserInteractedRef.current &&
            !showIdentificationModal &&
            hasUserInteractedRef.current &&
            !lastTurnHadUI.current;

        if (shouldAutoStart) {
            console.log("LOG [consultation-scheduler.tsx]: Auto-resuming microphone (Turn Complete)... Conditions met.");
            if (startRecordingRef.current) startRecordingRef.current();
        } else {
            console.log("LOG [consultation-scheduler.tsx]: Auto-resume SKIPPED. Conditions fail: ", { isConversationActive: isConversationActiveRef.current, isUIActive: isUIInteractionActiveRef.current, hasInteracted: hasUserInteractedRef.current, lastTurnHadUI: lastTurnHadUI.current });
            setIsBotThinking(false);
            updateStatus("Click mic to talk");
        }

        finishTurnTimeoutRef.current = null;
    }, [setIsAwaitingTurn, setIsBotThinking, showIdentificationModal]);

    // --- HANDLER: Backend Says Turn Complete (Triggered by 'AI Completed Speaking' or 'AI No Reply') ---
    const handleBackendTurnComplete = useCallback((shouldResume: boolean = true) => {
        turnCompleteReceivedRef.current = true;

        console.log("Backend Finish Signal. IsAudioPlaying:", isAudioPlayingRef.current, "ShouldResume:", shouldResume);

        // Clear any existing timeout (safety)
        if (finishTurnTimeoutRef.current) clearTimeout(finishTurnTimeoutRef.current);

        // --- NO REPLY LOGIC ---
        if (!shouldResume) {
            console.log("Backend signaled NO RESUME (No Reply). Stopping mic immediately.");
            if (stopRecordingRef.current) stopRecordingRef.current('user_stop');

            setIsAwaitingTurn(false);
            setIsBotThinking(false);


            // BUG FIX: Removed `recentInteraction` check. 
            // If the user spoke (Voice), we should show the error regardless of timing.
            // If the user typed (Text), `lastActionTypeRef` will be 'text', so we suppress.

            console.log(`[DEBUG] handleBackendTurnComplete: No Reply Signal. HasInteracted: ${hasUserInteractedRef.current}, ActionType: ${lastActionTypeRef.current}`);

            if (hasUserInteractedRef.current === false) {
                console.log(`[ConsultationScheduler] "No Reply" signal IGNORED. HasInteracted: ${hasUserInteractedRef.current}`);
                updateStatus("Click mic to speak");
            } else if (lastActionTypeRef.current === 'voice') {
                // Valid speech attempt failed -> Show Error
                // BUG FIX: Only show if we actually have some history or meaningful interaction
                // This prevents "I did not catch that" on immediate page load if a ghost timeout fires.
                if (transcriptionHistory.length > 0 || hasUserInteractedRef.current) {
                    console.log(`[ConsultationScheduler] Showing No Reply Message (ActionType: Voice).`);
                    updateStatus("Click mic to speak");
                    setShowNoReplyMessage(true); // SHOW MSG
                } else {
                    console.log(`[ConsultationScheduler] Suppressing No Reply Message (Empty History/Init).`);
                    updateStatus("Click mic to speak");
                }

                // BUG FIX: Cancel silence auto-restart if we show the error.
                // Otherwise, the 10s timer (from previous silence) will fire and reset the UI, hiding this message.
                if (silenceRestartTimeoutRef.current) {
                    clearTimeout(silenceRestartTimeoutRef.current);
                    silenceRestartTimeoutRef.current = null;
                }
            } else {
                // ActionType was Text or None -> Suppress
                console.log(`[ConsultationScheduler] 'No Reply' signal IGNORED (ActionType: ${lastActionTypeRef.current}).`);
                updateStatus("Click mic to speak");
            }

            return;
        }

        // SUCCESSFUL TURN COMPLETE (Resume = true)
        // No need to reset flags heavily as we check ActionType on failure only.

        if (!isAudioPlayingRef.current) {
            console.log("Ready to finish turn immediately.");
            executeFinishTurn();
        } else {
            console.log("Audio is currently playing. Waiting for playback to finish...");
        }
    }, [executeFinishTurn, updateStatus]);

    // --- HANDLER: Audio Playback Complete ---
    const handleAudioPlaybackComplete = useCallback(() => {
        isAudioPlayingRef.current = false;
        console.log("Audio Playback Complete. BackendDone:", turnCompleteReceivedRef.current);

        // Clear any existing timeout
        if (finishTurnTimeoutRef.current) clearTimeout(finishTurnTimeoutRef.current);

        if (turnCompleteReceivedRef.current) {
            // Backend already signaled done, so we can finish turn now.
            // Instant (0ms) as requested "don't wait for 2 seconds"
            finishTurnTimeoutRef.current = setTimeout(executeFinishTurn, 0);
        } else {
            console.log("Backend not done yet. Waiting for signal...");
        }
    }, [executeFinishTurn]);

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
        playAudioChunk: originalPlayAudioChunk, // Renamed to wrap
        clearAudioQueue,
        isRecordingRef,
        speechDetectedRef,
        audioBufferRef,
        resumeAudioContexts
    } = useAudioSession({
        onSilence: handleSilence,
        onSpeechDetected: handleSpeechDetected,
        sendBufferedAudio: handleSendBufferedAudio,
        onPlaybackComplete: handleAudioPlaybackComplete
    });

    // Proxy playAudioChunk to track status
    const playAudioChunk = useCallback((buffer: ArrayBuffer) => {
        isAudioPlayingRef.current = true;
        originalPlayAudioChunk(buffer);
    }, [originalPlayAudioChunk]);







    // Wrapper for existing stopRecording usage
    const stopRecording = useCallback((reason: 'user_stop' | 'silence' | 'ai_interrupt' | 'timeout') => {
        if (!isRecordingRef.current) return;

        if (reason === 'timeout') {
            logger.info("[ConsultationScheduler] Stop Recording: Timeout");
            stopRecordingUser();

            // --- BUG FIX: Only show timeout error if user has actually started interacting ---
            // Triggers at startup (VAD warmup) should be ignored visually
            if (hasUserInteractedRef.current) {
                updateStatus('Timeout. Click mic to speak.');
                setShowNoReplyMessage(true); // ENABLED: User wants "I didn't catch that" on silence timeout

                // BUG FIX: Cancel silence auto-restart if we show the error.
                if (silenceRestartTimeoutRef.current) {
                    clearTimeout(silenceRestartTimeoutRef.current);
                    silenceRestartTimeoutRef.current = null;
                }
            } else {
                logger.info("[ConsultationScheduler] Startup Timeout Ignored (Visuals suppressed).");
                updateStatus('Click mic to speak'); // Default state
            }

            setIsAwaitingTurn(false); // Ensure we are not stuck waiting
            return;
        }

        if (reason === 'user_stop') {
            // Check duration ???
            let totalSamples = 0; audioBufferRef.current.forEach(chunk => totalSamples += chunk.length);
            const durationMs = (totalSamples / 16000) * 1000;
            if (durationMs < MIN_SPEECH_DURATION_MS) { stopRecordingUser(); updateStatus('Microphone off.'); return; }

            if (!speechDetectedRef.current) isConversationActiveRef.current = false;
            stopRecordingUser();
            updateStatus('Microphone off.');

        } else if (reason === 'ai_interrupt') {
            stopRecordingUser();
            updateStatus('AI Speaking...');
        } else if (reason === 'silence') {
            // Prevent Double Trigger: If already awaiting turn (Backend processing), ignore new silence events.
            if (isAwaitingTurn) {
                console.log("LOG [consultation-scheduler]: Silence detected but already awaiting turn. Ignoring.");
                return;
            }

            // WITH BACKEND VAD: Always treat 'silence' signal as valid end-of-speech
            // Send turn complete
            let totalLength = 0;
            for (const c of audioBufferRef.current) totalLength += c.length;
            // Send Empty for turn complete marker if needed? Or just the last data with turn_complete=true
            let combinedBuffer = new Uint8Array(totalLength);
            let offset = 0;
            for (const c of audioBufferRef.current) { combinedBuffer.set(c, offset); offset += c.length; }
            sendWsMessage({ mime_type: "audio/pcm", data: arrayBufferToBase64(combinedBuffer.buffer), turn_complete: true }, 2, false);
            audioBufferRef.current = [];

            setIsAwaitingTurn(true); // LOCK: Prevent re-trigger

            stopRecordingUser(); // REVERT: Stop mic on silence
            setIsBotThinking(true); // REVERT: Show Processing
            updateStatus('Processing...'); // REVERT: Show Status
            // startResponseTimeout(); // REMOVED: Conflicted with 10s silence delay

            // --- SILENCE AUTO-RESTART (2s Delay) ---
            if (silenceRestartTimeoutRef.current) clearTimeout(silenceRestartTimeoutRef.current);
            hasReceivedResponseRef.current = false; // Reset validation

            // Only schedule restart if we are in an active conversation loop
            if (isConversationActiveRef.current) {
                silenceRestartTimeoutRef.current = setTimeout(() => {
                    // Check: If no backend response (text/audio) and not playing audio -> Resume Mic
                    if (!hasReceivedResponseRef.current && !isAudioPlayingRef.current && !isRecordingRef.current) {
                        console.log("LOG [consultation-scheduler]: Auto-enabling mic due to silence timeout (No backend response in 10s).");
                        // Do not auto-record, just enable the UI
                        setIsAwaitingTurn(false);
                        setIsBotThinking(false);

                        // TIMEOUT LOGIC:
                        // As per user request: "When you receive NO REPLY, only then you display, otherwise don't"
                        // So for silence timeout, we DO NOT show the error.
                        console.log("LOG [consultation-scheduler]: Silence timeout reset (No Error shown).");
                        updateStatus("Click mic to speak");
                        setShowNoReplyMessage(false);
                    } else {
                        console.log("LOG [consultation-scheduler]: Silence restart skipped. ResponseReceived:", hasReceivedResponseRef.current, "AudioPlaying:", isAudioPlayingRef.current);
                    }
                }, 20000);
            }
        }

    }, [stopRecordingUser, isRecordingRef, speechDetectedRef, audioBufferRef, updateStatus, sendWsMessage, startResponseTimeout, isAwaitingTurn]);


    // --- MOVED UP: TEXT MESSAGE SENDER & BOOKING HOOK ---
    // (Inserted here to satisfy dependencies: stopRecording < sendTextMessage < useBooking<startRecording)

    // --- CIRCULAR DEPENDENCY SOLVER ---
    const sendTextMessageImplementationRef = useRef<any>(null);

    const sendTextMessage = useCallback((textOverride?: string, hideFromHistory: boolean = false) => {
        // Proxy to implementation defined after hooks
        if (sendTextMessageImplementationRef.current) {
            lastActionTypeRef.current = 'text'; // Set Action Type to Text
            sendTextMessageImplementationRef.current(textOverride, hideFromHistory);
        } else {
            console.warn("sendTextMessage called before initialization");
        }
    }, []);




    const startRecording = useCallback(async (isFreshStart: boolean = false, fromForm: boolean = false) => {
        if (!isOnline) { updateStatus("No internet connection."); return; }


        if (isFreshStart) {
            lastActivityTimeRef.current = Date.now();
            setIsUIInteractionActive(false);
            hasUserInteractedRef.current = true;
            isConversationActiveRef.current = true;
        }
        startRecordingSession();

        // Reset coordination refs
        turnCompleteReceivedRef.current = false;
        isAudioPlayingRef.current = false;
        if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; } // Cancel pending finish

        setIsBotThinking(false); isConversationActiveRef.current = true;
        updateStatus('Listening...');
        setIsAwaitingTurn(false);
        lastTurnHadUI.current = false; // Reset for new turn

        // Clear silence timeout on start
        if (silenceRestartTimeoutRef.current) { clearTimeout(silenceRestartTimeoutRef.current); silenceRestartTimeoutRef.current = null; }
        setShowNoReplyMessage(false); // Reset Message
        lastActionTypeRef.current = 'voice'; // Set Action Type to Voice
    }, [isOnline, updateStatus, startRecordingSession]);

    // Call init on mount
    useEffect(() => { initializeAudio(); }, [initializeAudio]);

    useEffect(() => {
        startRecordingRef.current = startRecording;
        stopRecordingRef.current = stopRecording;
    }, [startRecording, stopRecording]);






    // --- MOVED DOWN: BOOKING HOOK ---
    // --- UI UPDATE MESSAGES ---
    const updateUIMessage = useCallback((history: ChatMessage[], index: number, uiData: any): ChatMessage[] => {
        // DO NOT set setIsBotThinking(false) here. Wait for playback complete.
        // Mark that this turn received UI
        lastTurnHadUI.current = true;

        const msg = history[index];

        if (uiData.type === 'ask_location') {
            _getUserLocation(uiData.id);

        } else if (uiData.type === 'summary_display' && uiData.summary) {
            // Re-structure to match expected usage (obj.summary.symptoms)
            const fullSummary = {
                summary: uiData.summary,
                areas_of_concern: uiData.areas_of_concern || [],
                investigation: uiData.investigation || [],
                diagnosis: uiData.diagnosis || [],
                prescriptions: uiData.prescriptions || [],
                summary_cost_inr: uiData.summary_cost_inr,
                session_cost_inr: uiData.session_cost_inr,
                total_cost_inr: uiData.total_cost_inr
            };
            msg.aiSummary = fullSummary;
            setLatestSummary(fullSummary);

            // LOGIC CHANGE: If Upload Panel is open, we CACHE the summary but don't show the Final Modal yet.
            // The onDone handler of UploadPanel will check `latestSummary`.
            if (isUploadModalOpen) {
                console.log("[ConsultationScheduler] Summary received but Upload Panel is open. Caching it.");
                setIsGeneratingSummary(false); // Stop Loading, keep modal hidden
            } else {
                console.log("[ConsultationScheduler] Summary received. Showing Final Modal immediately.");
                setIsGeneratingSummary(false); // Stop Loading
                setIsConsultationEnded(true);  // Show Modal
            }

        } else if (uiData.type === 'report_analysis_result') {
            const analysis = uiData.analysis || [];
            if (analysis.length > 0) {
                setUploadedReportAnalysis(prev => [...prev, ...analysis]);
            }
        } else if (uiData.type === 'report_analysis_complete') {
            setIsReportProcessing(false);
        } else if (uiData.type === 'consultation_ended') {

            logger.info("Consultation Ended. Checking for Summary...");

            // NEW LOGIC: Bypass summary if the user hasn't spoken
            const hasUserSpoken = history.some(msg => msg.role === 'user');
            if (!hasUserSpoken) {
                console.log("[ConsultationScheduler] No user history. Skipping summary screen and showing upload modal.");
                setIsConsultationEnded(true);
                setIsUploadModalOpen(true);
                return history;
            }

            // Check if we already have the summary (Background generation finished early)
            if (latestSummary) {
                console.log("[ConsultationScheduler] Summary was already cached. Showing Final Modal.");
                setIsConsultationEnded(true);
            } else {
                // Show Loading Screen while waiting for the background generation to finish
                setIsGeneratingSummary(true);
                console.log("[ConsultationScheduler] Summary not yet ready. Waiting...");
            }

            // REMOVED: Explicit trigger from Frontend. Backend now triggers it via 'enable_upload_mode'.
            // However, if we reached here WITHOUT 'enable_upload_mode' (shouldn't happen in this flow?), 
            // we might be stuck. But assuming standard flow, background task is already running.

            // console.log("[DEBUG] Sending generate_summary.");
            // sendWsMessage({ type: "generate_summary", uploadedReportAnalysis: uploadedReportAnalysisRef.current });
        }
        return history;
    }, [_getUserLocation, sendWsMessage, uploadedReportAnalysis, isUploadModalOpen]);


    // --- WEBSOCKET HOOK ---
    const {
        connect: connectToWebSocket,
        close: closeWebSocket,
        sendWsMessage: realSendWsMessage,
        isOnline: isWsOnline,
        isReconnecting,
        showNetworkBanner: wsShowNetworkBanner,
        responseTimeoutRef: wsResponseTimeoutRef,
        resetConnection
    } = useSessionWebSocket({
        sessionIdRef,
        patientFormDataRef,
        transcriptionHistory,
        setTranscriptionHistory,
        isRecordingRef,
        startRecording: startRecordingSession,
        stopRecording,
        playAudioChunk,
        clearAudioQueue,
        setIsAwaitingTurn,
        setIsBotThinking,
        setIsUIInteractionActive,
        updateStatus,
        updateError,

        currentModelMessageIdRef,
        currentUserMessageIdRef,
        updateUIMessage,
        onBackendTurnComplete: handleBackendTurnComplete,

        onSummaryError: (message: string) => {
            console.error("Summary Generation Failed:", message);
            setIsGeneratingSummary(false); // Stop loading animation
            updateError(`Summary failed: ${message}`);

        },

        setIsConsultationEnded,
        setLastTurnUsage,
        setCumulativeCostINR,
        setCumulativeInputTokens,
        setCumulativeOutputTokens,
        setCumulativeTotalTokens,

        showIdentificationModal: false, // Force false
        showLanguageModal,
        selectedConsultationType,
        lastActivityTimeRef,
        isConversationActiveRef,
        hasUserInteractedRef,
        isDeliberateCloseRef,
        isUIInteractionActiveRef,
        setIsGeneratingSummary, // PASS SETTER
        setIsUploadModalOpen, // PASS SETTER
        setIsSendingDetails, // PASS SETTER
        onBackendResponse: () => {
            hasReceivedResponseRef.current = true;
            // No need to reset ActionType here, it stays until next action.
            setIsBotThinking(false); // NEW: Stop "Processing..." when any response comes
            if (silenceRestartTimeoutRef.current) {
                clearTimeout(silenceRestartTimeoutRef.current);
                silenceRestartTimeoutRef.current = null;
            }
        },

    });

    // Override IsOnline if needed, or sync?
    // Local state `isOnline`. Hook has `isOnline`.
    // Hook logic replaces local logic.
    // I will sync `isOnline` with `isWsOnline`.
    useEffect(() => { setIsOnline(isWsOnline); }, [isWsOnline]);
    useEffect(() => { setShowNetworkBanner(wsShowNetworkBanner); }, [wsShowNetworkBanner]);
    // Sync timeout ref
    useEffect(() => { responseTimeoutRef.current = wsResponseTimeoutRef.current; }, [wsResponseTimeoutRef.current]);
    useEffect(() => { sendWsMessageRef.current = realSendWsMessage; }, [realSendWsMessage]);

    // --- LINK PROXY TO IMPLEMENTATION ---
    useEffect(() => {
        sendTextMessageImplementationRef.current = async (textOverride?: string, hideFromHistory: boolean = false) => {
            if (!isWsOnline) { updateStatus("No internet connection."); return; } // Use isWsOnline or isOnline logic
            lastActivityTimeRef.current = Date.now(); setIsUIInteractionActive(false); hasUserInteractedRef.current = true;
            if (isRecordingRef.current) stopRecording('user_stop');

            // --- BUG FIX: Reset "No Reply" message and cancel silence timeout on text send ---
            setShowNoReplyMessage(false);
            if (silenceRestartTimeoutRef.current) {
                clearTimeout(silenceRestartTimeoutRef.current);
                silenceRestartTimeoutRef.current = null;
            }

            const hasFiles = pendingFiles.length > 0;

            // --- UPLOAD FILES LOGIC ---
            if (pendingFiles.length > 0) {
                try {
                    const formData = new FormData();
                    formData.append('session_id', sessionIdRef.current || 'unknown_session');
                    pendingFiles.forEach((file, index) => {
                        // Ensure unique names if needed, or backend handles it
                        // Appending same key 'files' allows multiple files
                        formData.append('files', file);
                    });

                    updateStatus("Uploading files...");
                    setIsSendingDetails(true); // Show the "Sending details" modal

                    // Assuming API_BASE_URL is available or relative path
                    const response = await fetch(`${ENV.API_URL}${API_ENDPOINTS.UPLOAD_FILES}`, {
                        method: 'POST',
                        body: formData,
                    });

                    if (!response.ok) {
                        throw new Error(`Upload failed: ${response.statusText}`);
                    }

                    console.log("Files uploaded successfully.");

                    // NEW: Trigger Backend Parallel Report Analysis via WebSocket
                    const fileNames = pendingFiles.map(f => f.name);
                    setIsReportProcessing(true); // Set local processing state before clearing files
                    sendWsMessage({
                        role: "user",
                        mime_type: "application/json",
                        data: "", // unused for command
                        type: "analyze_reports",
                        filenames: fileNames
                    });

                    setPendingFiles([]); // Clear after upload
                    setIsSendingDetails(false); // Close the modal on success

                } catch (error) {
                    console.error("File upload failed:", error);
                    setIsSendingDetails(false); // Clear the modal on error
                    updateError("Failed to upload files. Please try again.");
                    return;
                }
            }


            const text = textOverride || inputText.trim();
            // Allow sending if text is empty BUT files were uploaded? 
            // Current backend expects text message. 
            // If user just sent files, we might want to send a placeholder text "Shared files."?
            const finalText = text || (pendingFiles.length === 0 ? "Shared some files." : "");
            // Wait, pendingFiles is cleared above. 
            // We need to know if we uploaded files. 
            // But we can't track it easily without local var.
            // Let's rely on text presence for now or just generic logic.
            // If text is present, send it. If not, check if we want to send placeholder.
            // Simplified: Require text or send placeholder if text empty.

            const messageText = text || (hasFiles ? "Okay" : "");

            if (!messageText && !isAudioReady) return;

            if (!hideFromHistory) {
                const newId = `user-${Date.now()}`;
                currentUserMessageIdRef.current = newId;
                setTranscriptionHistory(prev => [...prev, { id: newId, role: 'user', text: messageText, isPartial: false }]);
                if (!textOverride) setInputText('');
            }

            setIsAwaitingTurn(true);
            if (responseTimeoutRef.current) clearTimeout(responseTimeoutRef.current);
            responseTimeoutRef.current = setTimeout(handleResponseTimeout, RESPONSE_TIMEOUT_MS);

            // Reset coordination refs
            turnCompleteReceivedRef.current = false;
            isAudioPlayingRef.current = false;
            if (finishTurnTimeoutRef.current) { clearTimeout(finishTurnTimeoutRef.current); finishTurnTimeoutRef.current = null; } // Cancel pending finish

            isConversationActiveRef.current = true;
            lastTurnHadUI.current = false; // Reset for new turn
            sendWsMessage({ mime_type: "text/plain", data: messageText, role: "user" });
        };
    }, [isWsOnline, inputText, isAudioReady, isRecordingRef, stopRecording, sendWsMessage, handleResponseTimeout, updateStatus, pendingFiles]);


    // Fix for circular dependencies:
    useEffect(() => { stopRecordingRef.current = stopRecording; }, [stopRecording]);
    useEffect(() => { startRecordingRef.current = startRecording; }, [startRecording]);






    // --- Browser Network Listeners (MOVED DOWN TO FIX INIT ERROR) ---
    useEffect(() => {
        const handleOnline = () => {
            setIsOnline(true);
            setShowNetworkBanner(true);
            setTimeout(() => setShowNetworkBanner(false), 5000);
            updateStatus("Internet Restored. Please click the mic or try again.");

            setTranscriptionHistory(prev => {
                const lastMsg = prev[prev.length - 1];
                if (lastMsg?.role === 'user') {
                    return prev.slice(0, -1);
                }
                return prev;
            });
        };
        const handleOffline = () => {
            setIsOnline(false);
            setShowNetworkBanner(true);
            updateStatus("No Internet Connection. Reconnecting...");

            setIsBotThinking(false);
            setIsAwaitingTurn(false);

            stopRecording('user_stop');
        };

        if (!navigator.onLine) {
            handleOffline();
        }

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
    }, [stopRecording, updateStatus]);

    // --- Periodic Connectivity Check (Polling) ---
    useEffect(() => {
        const intervalId = setInterval(async () => {
            const result = await checkInternetConnectivity();
            if (!result.success && isOnline) {
                console.log("Polling detected offline state.");
                setIsOnline(false);
                setShowNetworkBanner(true);
                updateStatus("No Internet Connection. Reconnecting...");
                stopRecording('user_stop');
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




    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        lastActivityTimeRef.current = Date.now();
        setInputText(e.target.value);

        // --- BUG FIX: Reset "No Reply" message and cancel silence timeout on typing ---
        if (showNoReplyMessage) setShowNoReplyMessage(false);
        if (silenceRestartTimeoutRef.current) {
            clearTimeout(silenceRestartTimeoutRef.current);
            silenceRestartTimeoutRef.current = null;
        }
    };


    const endConsultationManual = useCallback(() => {
        console.log("LOG [consultation-scheduler]: Ending session manually...");
        if (isRecordingRef.current) stopRecording('user_stop');
        setIsBotThinking(true);
        updateStatus("Ending consultation...");
        sendWsMessage({ type: "end_session", role: "user" });
    }, [stopRecording, updateStatus, sendWsMessage]);


    const resetSession = useCallback(async () => {
        isDeliberateCloseRef.current = true; isConversationActiveRef.current = false; stopRecording('user_stop'); lastActivityTimeRef.current = Date.now();

        resetConnection(); // Hook reset

        if (responseTimeoutRef.current) { clearTimeout(responseTimeoutRef.current); responseTimeoutRef.current = null; }

        cleanupAudioNodes();

        setIsCheckingConnectivity(false); setTranscriptionHistory([]); setInputText('');


        currentModelMessageIdRef.current = null; currentUserMessageIdRef.current = null;
        setLastTurnUsage(null); setCumulativeCostINR(0); setCumulativeInputTokens(0); setCumulativeOutputTokens(0); setCumulativeTotalTokens(0);
        setLatestSummary(null); // Clear old summary from UI on new sessions
        setPatientFormData({ name: '', dob: '', gender: '', email: '', phone: '', consent: false, contactType: 'phone' });

        sessionIdRef.current = null;
        setIsAwaitingTurn(false); setIsBotThinking(false);
        sessionStorage.clear();
        setShowLanguageModal(true); setShowIdentificationModal(false);
        setIsConsultationEnded(false);
        setIsGeneratingSummary(false);
        setIsSendingDetails(false);
        setIsUIInteractionActive(false); hasUserInteractedRef.current = false; setSelectedConsultationType("");
        updateStatus('Select a language to begin');
    }, [stopRecording, updateStatus, cleanupAudioNodes, resetConnection]);


    // const handleModalClose = ... // Replaced by hook

    // --- UPDATED: DIRECT BOOKING HANDLER WITH STATIC AUDIO ---
    // --- UPDATED: DIRECT BOOKING HANDLER WITH STATIC AUDIO ---
    // const handleFinalBooking = ... // Replaced by hook

    // --- CONSULTATION COMPLETION HANDLERS ---


    const handleConsultationDone = useCallback(() => {
        setIsConsultationEnded(false);
        resetSession();
    }, [resetSession]);






    useEffect(() => {
        const watchdogInterval = setInterval(() => {
            const isSessionActive = !!sessionIdRef.current && !showLanguageModal;
            if (!isSessionActive) return;
            const timeSinceLastActivity = Date.now() - lastActivityTimeRef.current;
            if (isRecordingRef.current && timeSinceLastActivity > MIC_AUTO_OFF_MS) { stopRecording('user_stop'); updateStatus("Mic turned off due to silence."); return; }
            const isAiBusy = isBotThinking || isAwaitingTurn;
            if (!isRecordingRef.current && !isAiBusy && timeSinceLastActivity > SESSION_TIMEOUT_MS) { resetSession(); return; }
        }, 1000);
        return () => clearInterval(watchdogInterval);
    }, [resetSession, stopRecording, updateStatus, showLanguageModal, isBotThinking, isAwaitingTurn]);

    // --- REMOVED LEGACY FUNCTIONS REPLACED BY HOOK ---
    // (resetSession, handleWebSocketMessage, connectToWebSocket)






    // Cleanup moved to hook
    useEffect(() => {
        return () => {
            chatService.close();
            cleanupAudioNodes();
        };
    }, [cleanupAudioNodes]);


    const startAudioSession = useCallback(async (language: string) => {
        // Audio initialization is handled by useAudioSession hook on mount.
        // We just need to check dependencies and connect WS.
        if (isCheckingConnectivity) return;

        logger.info(`AppointmentScheduler: startAudioSession called with language: ${language}`);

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

            // Ensure audio context is resumed (for autoplay policy)
            await resumeAudioContexts();

            updateStatus("Connecting...");

            if (!sessionIdRef.current) {
                sessionIdRef.current = Math.random().toString().substring(10);
                logger.info(`AppointmentScheduler: Created new Session ID: ${sessionIdRef.current}`);
            }
            isDeliberateCloseRef.current = false;
            retryCountRef.current = 0;

            let finalLanguageCodes = aiConfigRef.current.language_codes;
            logger.info(`[LanguageCodeDebug] Raw language_codes from config: ${finalLanguageCodes} (Type: ${typeof finalLanguageCodes})`);

            if (typeof finalLanguageCodes === 'string' && finalLanguageCodes.toLowerCase() === 'normal mode') {
                const isoCode = LANGUAGE_ISO_MAP[language.toLowerCase()];
                logger.info(`[LanguageCodeDebug] 'normal mode' string detected. Selected Language: ${language}. Mapped ISO: ${isoCode}`);

                if (isoCode) {
                    logger.info(`AppointmentScheduler: 'normal mode' detected. Mapping '${language}' to ISO code '${isoCode}'`);
                    finalLanguageCodes = isoCode;
                } else {
                    logger.warn(`AppointmentScheduler: 'normal mode' detected but no ISO code found for '${language}'. Using 'auto'.`);
                    finalLanguageCodes = 'auto'; // Fallback
                }
            } else if (Array.isArray(finalLanguageCodes) && finalLanguageCodes.length > 0 && finalLanguageCodes[0].toLowerCase() === 'normal mode') {
                // Handle if it comes as an array
                const isoCode = LANGUAGE_ISO_MAP[language.toLowerCase()];
                logger.info(`[LanguageCodeDebug] 'normal mode' array detected. Selected Language: ${language}. Mapped ISO: ${isoCode}`);

                if (isoCode) {
                    logger.info(`AppointmentScheduler: 'normal mode' detected. Mapping '${language}' to ISO code '${isoCode}'`);
                    finalLanguageCodes = isoCode;
                }
            } else {
                logger.info(`[LanguageCodeDebug] Standard mode. Using codes: ${finalLanguageCodes}`);
            }

            logger.info(`[LanguageCodeDebug] Final language_codes sent to backend: ${finalLanguageCodes}`);


            try {
                const position = await geolocationService.getCurrentPosition();
                connectToWebSocket(
                    sessionIdRef.current,
                    language,
                    WEBSOCKET_URL_BASE,
                    position.coords.latitude,
                    position.coords.longitude,
                    undefined, // clinic_name
                    undefined, // clinic_number
                    undefined, // clinic_id
                    aiConfigRef.current.ai_mode || undefined,
                    aiConfigRef.current.model_intelligence || undefined,
                    aiConfigRef.current.voice_gender || undefined,
                    aiConfigRef.current.voice_quality || undefined,
                    appointmentId || undefined,
                    aiConfigRef.current.stt_model || undefined,
                    finalLanguageCodes || undefined,
                    aiConfigRef.current.llm_model || undefined
                );
            } catch (geoError) {
                logger.warn("AppointmentScheduler: Geolocation failed or denied.", geoError);
                connectToWebSocket(
                    sessionIdRef.current,
                    language,
                    WEBSOCKET_URL_BASE,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    undefined,
                    aiConfigRef.current.ai_mode || undefined,
                    aiConfigRef.current.model_intelligence || undefined,
                    aiConfigRef.current.voice_gender || undefined,
                    aiConfigRef.current.voice_quality || undefined,
                    appointmentId || undefined,
                    aiConfigRef.current.stt_model || undefined,
                    finalLanguageCodes || undefined,
                    aiConfigRef.current.llm_model || undefined
                );
            }
            setIsUIInteractionActive(false);

        } catch (e) {
            updateError("Connection setup failed.");
            logger.error("AppointmentScheduler: Connection setup failed.", e);
            console.error(e);
        } finally {
            setIsCheckingConnectivity(false);
        }
    }, [isCheckingConnectivity, connectToWebSocket, updateStatus, updateError, resumeAudioContexts, appointmentId]);


    const toggleRecording = useCallback((fromForm: boolean = false) => {
        lastActivityTimeRef.current = Date.now();
        logger.info(`AppointmentScheduler: toggleRecording called. fromForm=${fromForm}, currentRecording=${isRecording}`);
        if (isBotThinking || isAwaitingTurn) { logger.debug("AppointmentScheduler: toggleRecording ignored (AI busy)."); return; }
        if (isRecording) stopRecording('user_stop'); else { setInputText(''); startRecording(true, fromForm); }
    }, [isRecording, startRecording, stopRecording, isBotThinking, isAwaitingTurn]);


    const handleVideoProceed = useCallback(() => {
        setShowVideoIntro(false);
        // Initialize audio (request mic permission)
        initializeAudio();
        resumeAudioContexts();
        // Play silent buffer to warm up audio pipeline
        playAudioChunk(new ArrayBuffer(1200));

        if (appointmentId) {
            startAudioSession(selectedLanguage);
        } else {
            updateError("Appointment not verified.");
        }
    }, [initializeAudio, resumeAudioContexts, playAudioChunk, startAudioSession, appointmentId, selectedLanguage]);


    const handleLanguageSelect = useCallback((language: string) => {
        logger.info(`AppointmentScheduler: Language selected: ${language}`);
        lastActivityTimeRef.current = Date.now();
        setSelectedLanguage(language);
        setShowLanguageModal(false);
        setShowVideoIntro(true); // Show Video Intro
    }, []);

    // NEW: Sync Video and Audio logic
    useEffect(() => {
        if (showVideoIntro && videoRef.current && audioIntroRef.current) {
            // Attempt to play both simultaneously
            const playMedia = async () => {
                try {
                    videoRef.current!.currentTime = 0;
                    audioIntroRef.current!.currentTime = 0;
                    // Mute video so it doesn't overlap the separate audio tag
                    videoRef.current!.muted = true;
                    await Promise.all([
                        videoRef.current!.play(),
                        audioIntroRef.current!.play()
                    ]);
                } catch (err) {
                    logger.error("Error syncing video/audio playback", err);
                }
            };
            playMedia();
        }
    }, [showVideoIntro, videoRef.current, audioIntroRef.current]);

    // --- UPDATED: HANDLE ID COMPLETE REMOVED ---
    // handleIdentificationComplete removed.


    // const handleBookDoctor = ... // Replaced by hook

    useEffect(() => {
        const timeoutId = setTimeout(() => { if (scrollAreaRef.current) { const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]'); if (viewport) viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth', }); } }, 100);
        return () => clearTimeout(timeoutId);
    }, [transcriptionHistory, isBotThinking]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); logger.info("AppointmentScheduler: User pressed Enter to send text."); sendTextMessage(); } };
    const handleOptionClick = (option: string) => { setIsUIInteractionActive(false); if (option !== "In-Person" && option !== "Tele-Consultation") setSelectedConsultationType(option); sendTextMessage(option); };
    const handleSlotClick = (clinicName: string) => { console.warn("handleSlotClick is deprecated."); };
    const showSendButton = inputText.trim() !== '' || pendingFiles.length > 0;
    const statusMessage = isReconnecting ? status : awaitingLocationPermission ? 'Allow location access...' : error || status;
    const safeHistory = transcriptionHistory || [];
    const paymentConfirmationIndex = safeHistory.findIndex(m => m.isPaymentConfirmation);
    const messagesBeforePayment = (paymentConfirmationIndex === -1) ? transcriptionHistory : transcriptionHistory.slice(0, paymentConfirmationIndex);
    const messagesAfterPayment = (paymentConfirmationIndex === -1) ? [] : transcriptionHistory.slice(paymentConfirmationIndex);

    // Get the last bot message for the "current question only" view
    const lastBotMessage = transcriptionHistory.filter(m => m.role === 'model').slice(-1)[0];

    const handleSelectInputFields = () => { setInputFieldFocused(!inputFieldFocused); if (isRecording) stopRecording('user_stop'); }
    const handleStatusChange = () => { if (!isRecording) { startRecording(true); } else { stopRecording('user_stop'); } setInputFieldFocused(!inputFieldFocused); }



    const handleMouseLeave = () => {
        if (isRecording) {
            stopRecording('user_stop')
        }

    }

    // FILE UPLOAD CHANGE FUNCTION
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: string) => {

        const files = Array.from(e.target.files || []);
        // if (files.length > 0) {
        //     onFileUpload(files);
        //     toast.success(`${files.length} ${type} uploaded`);
        // }
        // Clear the input
        e.target.value = '';

    };

    // --- BLOCK RENDER IF APPOINTMENT NOT LOADED (Placed after hooks) ---
    if (isAppointmentLoading) {
        return (
            <div className="h-full w-full flex items-center justify-center bg-gray-50">
                <div className="flex flex-col items-center gap-4 p-8 bg-white rounded-2xl shadow-sm border border-gray-100">
                    <Loader2 className="h-8 w-8 animate-spin text-[#08A9A2]" />
                    <p className="text-sm font-medium text-gray-500">Verifying Appointment...</p>
                </div>
            </div>
        );
    }




    if (appointmentError) {
        return (
            <div className="h-full w-full flex items-center justify-center bg-gray-50 p-6">
                <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100 text-center">
                    <div className="h-14 w-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-5">
                        <AlertCircle className="h-7 w-7 text-red-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">Access Issue</h3>
                    <p className="text-base text-gray-600 leading-relaxed mb-6">{appointmentError}</p>
                    <div className="pt-6 border-t border-gray-100">
                        <p className="text-xs text-gray-400 font-medium uppercase tracking-wide">Please Check Your Link or Contact Support</p>
                    </div>
                </div>
            </div>
        );
    }

    // Extract primary color from gradient for solid/tint usage
    const primaryColor = activeGradient.match(/from-([a-z]+)-/)?.[1] || 'teal';

    const activeTheme = THEME_VARIANTS[primaryColor] || THEME_VARIANTS['teal'];

    return (
        <div className={`flex flex-col h-full bg-[conic-gradient(at_top_right,_var(--tw-gradient-stops))] ${activeTheme.gradientFrom} via-slate-50 ${activeTheme.gradientTo} relative overflow-hidden`}>
            <NetworkStatusBanner isOnline={isOnline} show={showNetworkBanner} />

            {/* --- Modals --- */}
            {showLanguageModal && (
                <LanguageModal
                    onLanguageSelect={handleLanguageSelect}
                    allowedLanguages={availableLanguages}
                    gradient={activeGradient}
                    primaryColor={primaryColor}
                />
            )}

            {/* --- VIDEO INTRO MODAL --- */}
            {showVideoIntro && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-500">
                    <div className="relative w-full max-w-4xl bg-black rounded-2xl overflow-hidden shadow-2xl flex flex-col items-center">
                        {/* Compute specific media sources based on language mapping */}
                        {(() => {
                            const selectedCollector = symptomCollectorsData[0]; // Take the first collector assuming 1-1 mapping
                            let videoUrl = "";
                            let audioUrl = "";

                            if (selectedCollector) {
                                videoUrl = selectedCollector.symptom_collector_video || "";
                                const selectedLangData = selectedCollector.languages_with_audio?.find(
                                    (l: any) => l.name.toLowerCase() === selectedLanguage?.toLowerCase()
                                );
                                if (selectedLangData && selectedLangData.language_audio) {
                                    audioUrl = selectedLangData.language_audio;
                                }
                                console.log("LOG [consultation-scheduler]: Resolved Video URL:", videoUrl);
                                console.log("LOG [consultation-scheduler]: Resolved Audio URL:", audioUrl);
                            }

                            return (
                                <>
                                    <video
                                        ref={videoRef}
                                        src={videoUrl || undefined}
                                        className="w-full max-h-[70vh] object-contain"
                                        controls={false}
                                        playsInline
                                        muted // Audio comes from the separate audio element
                                        // onEnded triggers naturally if video matches audio length, but we usually sync on audio ended.
                                        onEnded={() => { /* Wait for audio ended if longer */ }}
                                    />
                                    <audio
                                        ref={audioIntroRef}
                                        src={audioUrl || undefined}
                                        onEnded={() => {
                                            // Optional: Handle what happens when audio finishes
                                        }}
                                    />
                                </>
                            );
                        })()}
                        <div className="w-full p-6 flex flex-wrap gap-4 items-center justify-center bg-gray-900/50 backdrop-blur-sm border-t border-white/10">
                            <button
                                onClick={() => {
                                    if (videoRef.current) { videoRef.current.currentTime = 0; videoRef.current.play(); }
                                    if (audioIntroRef.current) { audioIntroRef.current.currentTime = 0; audioIntroRef.current.play(); }
                                }}
                                className="px-6 py-2.5 rounded-full border border-white/20 text-white hover:bg-white/10 transition-colors uppercase tracking-wider text-xs font-bold flex items-center gap-2"
                            >
                                <RotateCcw className="w-4 h-4" /> Replay
                            </button>



                            <button
                                onClick={handleVideoProceed} // We might need to ensure this is defined or mapped properly based on context
                                className={cn(
                                    "px-8 py-2.5 rounded-full text-white font-bold uppercase tracking-wider text-xs shadow-lg transform transition-all hover:scale-105 active:scale-95 flex items-center gap-2",
                                    `${activeTheme.solidBgHeavy} bg-gradient-to-r ${activeGradient} ${activeTheme.buttonShadow}`
                                )}
                            >
                                Proceed <CheckCircle2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            )}



            <div className={cn("flex flex-col h-full", (showLanguageModal) && "opacity-50 pointer-events-none")}>

                {/* Header */}
                <div className="bg-white/70 backdrop-blur-xl border-b border-white/20 px-6 py-4 flex items-center justify-between shadow-sm z-20 sticky top-0">
                    <div className="flex items-center gap-3">

                        <div className={`w-10 h-10 rounded-full bg-gradient-to-r ${activeGradient} flex items-center justify-center p-0.5 shadow-md group`}>
                            <div className="w-full h-full rounded-full bg-white overflow-hidden">
                                <img src={`${ENV.BASE_PATH}/image/linqMDlogo.png`} className="w-full h-full object-contain p-1 group-hover:scale-110 transition-transform duration-500" alt="Logo" />
                            </div>
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-gray-900 tracking-tight">LinQMD</h1>
                            <p className={cn("text-[10px] font-bold uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r", activeGradient)}>Smart Healthcare Assistant</p>
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">

                    {/* LEFT SIDE: Bot Text Area (Chat) */}
                    <div className="flex-1 md:flex-[3] flex flex-col order-2 md:order-1 relative overflow-hidden bg-transparent">

                        {/* Fixed Status Badge Header */}
                        <div className="flex-none px-4 pt-6 md:px-12 md:pt-12 pb-2 z-10 flex justify-center md:justify-start">
                            <div className="animate-in fade-in slide-in-from-left duration-700">
                                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur-md border border-teal-100 shadow-sm animate-fade-in">
                                    <span className="relative flex h-2.5 w-2.5">
                                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${activeTheme.pingBg} opacity-75`}></span>
                                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${activeTheme.solidBgHeavy}`}></span>
                                    </span>
                                    <span
                                        className={cn(
                                            "text-xs font-bold uppercase tracking-widest bg-clip-text text-transparent",
                                            `bg-gradient-to-r ${activeGradient}`
                                        )}
                                    >
                                        Consultation in Progress
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Scrollable Chat History */}
                        <div className="flex-1 overflow-y-auto px-4 md:px-12 pb-4 pt-2 scroll-smooth">
                            <div className="w-full max-w-2xl mx-auto flex flex-col justify-center min-h-[50%]">
                                {/* Greeting/Context Text */}

                                {/* Main Chat/Response Card */}
                                <div className="relative group perspective-1000">
                                    <div className={`absolute -inset-1 bg-gradient-to-r ${activeGradient} rounded-[2.5rem] blur opacity-25 group-hover:opacity-100 transition duration-1000 group-hover:duration-200`}></div>
                                    <div className={`relative bg-white/90 backdrop-blur-sm rounded-[2rem] shadow-2xl ${activeTheme.shadow} p-6 md:p-10 border border-white/50 min-h-[150px] flex flex-col justify-center transition-transform duration-500`}>
                                        {lastBotMessage ? (
                                            <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                                                <MessageBubble
                                                    // key={lastBotMessage.id} // REMOVED to prevent unmounting/flickering on updates
                                                    message={lastBotMessage}
                                                    isPartial={lastBotMessage.isPartial}
                                                    onOptionSelect={handleOptionClick}
                                                    onSlotSelect={handleSlotClick}
                                                    sendTextMessage={sendTextMessage}
                                                    date={appointmentDate}
                                                    doctorName={dynamicClinicName}
                                                    isSessionReady={isAudioReady}
                                                    isInteractionDisabled={isBotThinking || isAwaitingTurn || !isOnline}
                                                    primaryColor={primaryColor} // Pass primaryColor used for theming
                                                    isUploadModalOpen={isUploadModalOpen}
                                                />
                                                {lastBotMessage.isPartial && (
                                                    <div className="flex gap-1 mt-2 px-4">
                                                        <span className={`w-1.5 h-1.5 ${activeTheme.solidBg} rounded-full animate-bounce`} />
                                                        <span className={`w-1.5 h-1.5 ${activeTheme.solidBg} rounded-full animate-bounce [animation-delay:0.2s]`} />
                                                        <span className={`w-1.5 h-1.5 ${activeTheme.solidBg} rounded-full animate-bounce [animation-delay:0.4s]`} />
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center gap-4 text-gray-300 py-4">
                                                <Loader2 className="w-8 h-8 animate-spin" />
                                                <p className="font-medium">Initializing Assistant...</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Input Area (Flex Item) */}
                        <div className={`flex-none p-4 md:p-12 z-20 bg-white/90 backdrop-blur-md border-t ${activeTheme.separatorBorder}`}>
                            <div className="w-full max-w-2xl mx-auto flex gap-3 items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                                <div className="flex-1 relative">
                                    <Input
                                        type="text"
                                        value={inputText}
                                        onChange={handleInputChange}
                                        onKeyDown={handleKeyDown}
                                        placeholder={isRecording ? "Listening..." : "Type your message here..."}
                                        className={`w-full h-14 pl-14 pr-16 rounded-full bg-white border border-gray-200 shadow-xl ${activeTheme.shadow} text-sm md:text-base text-gray-900 focus-visible:ring-2 ${activeTheme.inputRing} placeholder:text-gray-400 transition-all`}
                                        disabled={!isAudioReady || !isOnline || isBotThinking || isAwaitingTurn || isUploadModalOpen || isConsultationEnded}
                                    />
                                    <button
                                        onClick={() => sendTextMessage()}
                                        disabled={(!inputText.trim() && pendingFiles.length === 0) || isAwaitingTurn || isUploadModalOpen || isConsultationEnded}
                                        className={cn(
                                            "absolute right-2 top-2 p-3 rounded-xl transition-all duration-300 shadow-md flex items-center justify-center",
                                            `bg-gradient-to-r ${activeGradient} text-white hover:shadow-lg hover:${activeTheme.buttonShadowLight} active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none`
                                        )}
                                    >
                                        <Send className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* RIGHT SIDE: Visual AI / Doctor Representation */}
                    <div className="flex-none md:flex-[1.3] flex flex-col items-center justify-center p-2 md:p-12 order-1 md:order-2 overflow-hidden relative min-h-[40vh] md:min-h-auto">
                        {/* Aurora Background Effect */}
                        {/* Aurora Background Effect */}
                        <div className="absolute inset-0 pointer-events-none opacity-40">
                            <div className={`absolute top-0 left-1/4 w-96 h-96 ${activeTheme.solidBg} rounded-full mix-blend-multiply filter blur-3xl animate-aurora opacity-50`}></div>
                            <div className={`absolute top-0 right-1/4 w-96 h-96 ${activeTheme.solidBg} rounded-full mix-blend-multiply filter blur-3xl animate-aurora [animation-delay:2s] opacity-50`}></div>
                            <div className={`absolute -bottom-32 left-1/3 w-96 h-96 ${activeTheme.solidBgHeavy} rounded-full mix-blend-multiply filter blur-3xl animate-aurora [animation-delay:4s] opacity-50`}></div>
                        </div>

                        <div className="flex flex-col items-center gap-2 md:gap-8 max-w-full relative z-10">

                            {/* The Animated Ring Area */}
                            <div className="relative flex items-center justify-center p-2 md:p-6">
                                {/* Ripple Layers */}
                                {(isAwaitingTurn || isBotThinking) && !isUploadModalOpen && !isConsultationEnded && !isGeneratingSummary && !isSendingDetails && (
                                    <>
                                        <div className={`absolute w-[115%] h-[115%] rounded-full bg-gradient-to-r ${activeGradient} opacity-20 animate-ripple-out`} />
                                        <div className={`absolute w-[115%] h-[115%] rounded-full bg-gradient-to-r ${activeGradient} opacity-10 animate-ripple-out [animation-delay:0.75s]`} />
                                    </>
                                )}

                                {/* Doctor Avatar Circle */}
                                <div className={cn(
                                    "relative w-24 h-24 md:w-56 md:h-56 rounded-full border-[4px] md:border-[6px] border-white/80 shadow-[0_20px_60px_-10px_rgba(0,0,0,0.15)] overflow-hidden z-10 transition-all duration-500 bg-white",
                                    ((isAwaitingTurn || isBotThinking) && !isUploadModalOpen && !isConsultationEnded && !isGeneratingSummary && !isSendingDetails) ? `scale-105 ring-4 ${activeTheme.ring} ring-offset-4 ring-offset-white/50` : "scale-100"
                                )}>
                                    <img
                                        src="https://d2vvc091k8tmib.cloudfront.net/s3fs-public/2024-10/dr_balachandra_bv.webp"
                                        className="w-full h-full object-cover object-top scale-[1.05]"
                                        alt="Doctor Profile"
                                    />
                                    {isBotThinking && (
                                        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-black/20 backdrop-blur-[2px] flex items-center justify-center z-20">
                                            <div className="flex gap-1.5 mb-2">
                                                <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.32s]"></div>
                                                <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.16s]"></div>
                                                <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Info & Status */}
                            <div className="text-center">
                                <h3 className="text-base md:text-2xl font-black text-gray-800 tracking-tight drop-shadow-sm">Dr. Balachandra BV</h3>
                                <div className="flex items-center justify-center mt-2">
                                    <div className={cn(
                                        "px-3 py-1 md:px-4 md:py-1.5 rounded-full flex items-center gap-2 border shadow-sm transition-all duration-300",
                                        isBotThinking ? `${activeTheme.bg} ${activeTheme.border}` :
                                            isAwaitingTurn ? `${activeTheme.bg} ${activeTheme.border}` :
                                                "bg-slate-50 border-slate-100"
                                    )}>
                                        <div className={cn("w-1.5 h-1.5 md:w-2 md:h-2 rounded-full transition-all duration-300",
                                            isBotThinking ? `${activeTheme.solidBgHeavy} animate-pulse` :
                                                isAwaitingTurn ? `${activeTheme.solidBgHeavy} animate-ping` :
                                                    "bg-slate-400"
                                        )} />
                                        <span className={cn("text-[10px] md:text-xs font-bold tracking-widest uppercase",
                                            isBotThinking ? activeTheme.badgeText :
                                                isAwaitingTurn ? activeTheme.badgeText :
                                                    "text-slate-500"
                                        )}>
                                            {isBotThinking ? "Processing..." : isAwaitingTurn ? "Speaking" : "Listening"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Interaction Control (Mic) */}
                            <div className="mt-2 md:mt-4 scale-100 md:scale-[1.3] transform duration-500 flex flex-col items-center">
                                {isRecording ? (
                                    <VoiceWave isRecording={true} stopRecording={() => stopRecording('user_stop')} gradient={activeGradient} primaryColor={primaryColor} />
                                ) : (
                                    <button
                                        onPointerDown={() => startRecording(true, false)}
                                        className={cn(
                                            "p-4 md:p-6 rounded-full shadow-2xl transition-all duration-300 flex items-center justify-center group relative overflow-hidden",
                                            (!isAudioReady || isBotThinking || isAwaitingTurn || !isOnline || isUploadModalOpen || isConsultationEnded)
                                                ? "bg-gray-100 text-gray-300 cursor-not-allowed"
                                                : `bg-gradient-to-r ${activeGradient} text-white hover:scale-110 ${activeTheme.buttonShadow} active:scale-95`
                                        )}
                                        disabled={!isAudioReady || isBotThinking || isAwaitingTurn || !isOnline || isUploadModalOpen || isConsultationEnded}
                                    >
                                        <div className="absolute inset-0 bg-white/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                                        <Mic className="w-6 h-6 md:w-7 md:h-7 group-hover:animate-pulse relative z-10" />
                                    </button>
                                )}
                                {showNoReplyMessage && !isRecording && !isUploadModalOpen && (
                                    <div className="mt-4 animate-in fade-in slide-in-from-top-2 duration-500">
                                        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-red-50/90 backdrop-blur-md border border-red-100 shadow-sm">
                                            <AlertCircle className="w-3 h-3 text-red-500 animate-pulse" />
                                            <span className="text-xs font-bold text-red-600 tracking-wide">
                                                I didn't catch that. Please try again.
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="mt-4 md:mt-16">
                                <button
                                    onClick={() => endConsultationManual()}
                                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/90 backdrop-blur border ${activeTheme.border} shadow-sm hover:${activeTheme.bg} transition-colors group`}
                                >
                                    <RotateCcw className={`w-4 h-4 ${activeTheme.iconText} group-hover:-rotate-90 transition-transform duration-500`} />
                                    <span className={`text-xs font-bold ${activeTheme.titleText} uppercase tracking-wide`}>End Session</span>
                                </button>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            {/* --- Modals for Global States --- */}
            {
                isGeneratingSummary && !isUploadModalOpen && (
                    <div className={`fixed inset-0 z-[70] flex items-center justify-center backdrop-blur-md p-4 animate-in fade-in duration-500 ${activeTheme.bg}/80`}>
                        <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-sm w-full text-center space-y-6">
                            <div className={`h-20 w-20 rounded-full flex items-center justify-center mx-auto animate-bounce ${activeTheme.iconBg}`}>
                                <Loader2 className={`h-10 w-10 animate-spin ${activeTheme.iconText}`} />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-2xl font-black text-gray-900 leading-tight">Syncing Records</h3>
                                <p className="text-gray-500 font-medium">Please wait while we provide your information to the doctor...</p>
                            </div>
                        </div>
                    </div>
                )
            }

            {
                isSendingDetails && (
                    <div className={`fixed inset-0 z-[75] flex items-center justify-center backdrop-blur-md p-4 animate-in fade-in duration-500 ${activeTheme.bg}/80`}>
                        <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-sm w-full text-center space-y-6">
                            <div className={`h-20 w-20 rounded-full flex items-center justify-center mx-auto animate-bounce ${activeTheme.iconBg}`}>
                                <Loader2 className={`h-10 w-10 animate-spin ${activeTheme.iconText}`} />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-2xl font-black text-gray-900 leading-tight">Sharing Details</h3>
                                <p className="text-gray-500 font-medium">Your details are being provided to the doctor, please wait...</p>
                            </div>
                        </div>
                    </div>
                )
            }

            {
                isUploadModalOpen && (
                    <UploadPanel
                        setshowUploadPanal={setIsUploadModalOpen}
                        onFilesSelected={handleFilesSelected}
                        files={pendingFiles}
                        onRemoveFile={handleRemoveFile}
                        onDone={() => {
                            const hasAttachedFiles = pendingFiles.length > 0;
                            // Also check if any reports were actually processed
                            const hasProcessedReports = uploadedReportAnalysis.length > 0;
                            const hasUserSpoken = transcriptionHistory.some(msg => msg.role === 'user');

                            sendTextMessage("Done");
                            setIsUploadModalOpen(false);

                            if (!hasUserSpoken) {
                                console.log("[ConsultationScheduler] No user history. Finishing session without waiting for summary.");
                                setIsConsultationEnded(true);
                                setIsGeneratingSummary(false);
                                return;
                            }

                            // Clear previous reports immediately to avoid showing old data before new data arrives
                            // (Actually, wait... if we clear it here, the frontend state loses the reports too.
                            // Let's just clear the latestSummary so it forces a loading screen if reports were uploaded)

                            // IMMEDIATE SUMMARY DISPLAY LOGIC
                            if (latestSummary && !hasAttachedFiles && !hasProcessedReports) {
                                console.log("[ConsultationScheduler] Summary already cached and no new reports. Showing immediately.");
                                setIsConsultationEnded(true);
                            } else {
                                console.log("[ConsultationScheduler] Summary waiting on reports or background task. Showing loading screen.");
                                setLatestSummary(null); // Force it to clear the old cached one if reports were uploaded
                                setIsGeneratingSummary(true);
                            }
                        }}
                        gradient={activeGradient}
                        primaryColor={primaryColor}
                    />
                )
            }

            {
                isConsultationEnded && !isUploadModalOpen && (
                    <div className={`fixed inset-0 z-[70] flex items-center justify-center backdrop-blur-md p-4 animate-in fade-in duration-500 overflow-y-auto ${activeTheme.bg}/80`}>
                        <div className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-4xl w-full text-center space-y-6 my-auto">
                            <div className={`h-16 w-16 rounded-full flex items-center justify-center mx-auto ${activeTheme.iconBg}`}>
                                <CheckCircle2 className={`h-8 w-8 ${activeTheme.iconText}`} />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-3xl font-black text-gray-900 leading-tight">Session Ended</h3>
                                <p className="text-gray-500 font-medium text-lg">Everything is shared with the doctor. You can now close this window.</p>
                            </div>

                            {latestSummary && (
                                <div className="text-left space-y-4 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                                    <div className={`rounded-2xl p-4 ${activeTheme.bg} border ${activeTheme.border}`}>
                                        <div className="flex items-center gap-2 mb-3">
                                            <div className={`p-1 rounded-md ${activeTheme.iconBg}`}>
                                                <FileText className={`w-4 h-4 ${activeTheme.iconText}`} />
                                            </div>
                                            <span className={`text-xs font-bold uppercase tracking-wider ${activeTheme.titleText}`}>Medical Summary</span>
                                        </div>

                                        {latestSummary.summary?.symptoms?.length > 0 && (
                                            <div className="space-y-3">
                                                {latestSummary.summary.symptoms.map((s: any, i: number) => (
                                                    <div key={i} className="flex flex-col gap-1 p-2 rounded-lg bg-white/50">
                                                        <div className="flex justify-between items-center">
                                                            <span className="text-sm font-bold text-gray-800">{s.symptom}</span>
                                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${activeTheme.badgeText} ${activeTheme.badgeBg}`}>{s.duration}</span>
                                                        </div>
                                                        <div className="flex flex-col gap-1 mt-1 text-xs text-gray-500 font-medium">
                                                            <div className="flex flex-wrap gap-x-4">
                                                                {s.severity && <span>Severity: <span className="text-gray-700">{s.severity}</span></span>}
                                                                {s.progression && <span>Progression: <span className="text-gray-700">{s.progression}</span></span>}
                                                            </div>
                                                            {s.nature && <div>Nature: <span className="text-gray-700">{s.nature}</span></div>}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {latestSummary.summary?.clinical_notes?.length > 0 && (
                                        <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 mt-4">
                                            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-3">Clinical Notes</span>
                                            <ul className="space-y-3">
                                                {latestSummary.summary.clinical_notes.map((point: string, i: number) => (
                                                    <li key={i} className="text-sm text-gray-600 leading-snug flex gap-2">
                                                        <span className="text-gray-300 flex-shrink-0 mt-1">•</span>
                                                        {point}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            )}


                            {(uploadedReportAnalysis.length > 0 || isReportProcessing) && (
                                <div className="text-left space-y-4 max-h-[25vh] overflow-y-auto pr-2 custom-scrollbar mb-4">
                                    <div className={`rounded-2xl p-4 ${activeTheme.bg} border ${activeTheme.border}`}>
                                        <div className="flex items-center gap-2 mb-3">
                                            <div className={`p-1 rounded-md ${activeTheme.iconBg}`}>
                                                <FileText className={`w-4 h-4 ${activeTheme.iconText}`} />
                                            </div>
                                            <span className={`text-xs font-bold uppercase tracking-wider ${activeTheme.titleText}`}>Uploaded Report Analysis</span>
                                        </div>

                                        {isReportProcessing && <p className="text-sm text-gray-500 italic flex items-center gap-2"><Loader2 className="h-3 w-3 animate-spin" /> Upload report analysis is in progress, please wait, while we are working on it.</p>}

                                        {uploadedReportAnalysis.length > 0 && (
                                            <div className="space-y-3">
                                                {uploadedReportAnalysis.map((item: any, i: number) => (
                                                    <div key={i} className="flex flex-col gap-1 p-2 rounded-lg bg-white/50 border border-white/20">
                                                        <div className="flex justify-between items-center">
                                                            <span className="text-sm font-bold text-gray-800">{item.parameter}</span>
                                                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${activeTheme.badgeText} ${activeTheme.badgeBg}`}>{item.value}</span>
                                                        </div>
                                                        <div className="flex flex-wrap gap-x-4 text-xs text-gray-500 font-medium">
                                                            <span>Section: <span className="text-gray-700">{item.section}</span></span>
                                                            <span className={item.status === 'High' || item.status === 'Positive' ? 'text-red-500 font-bold' : 'text-gray-700'}>{item.status}</span>
                                                            {item.sourceFile && <span className="text-gray-400">({item.sourceFile})</span>}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <Button onClick={handleConsultationDone} className={cn("w-full h-14 rounded-2xl text-white font-black text-lg shadow-xl transition-transform active:scale-95 hover:brightness-110", `bg-gradient-to-r ${activeGradient} ${activeTheme.buttonShadowLight}`)}>
                                Done
                            </Button>
                        </div>
                    </div>
                )
            }
        </div >
    );
}
