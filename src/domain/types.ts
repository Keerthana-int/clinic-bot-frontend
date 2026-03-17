import React from 'react';

export interface Slot {
  doctor_name: string;
  clinic_name: string;
  distance_km: number | string;
  best_available_slot: string;
  cost: number | string;
  date: string;
}

export interface DoctorData {
  id?: string;
  doctor_name: string;
  Doctor_Speciality: string;
  Experience: string;
  Availability: string;
  doctor_photo: string;
  doctor_link: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  text?: string;
  isPartial?: boolean;
  isPaymentConfirmation?: boolean;

  // Custom UI elements
  consultationOptions?: string[];
  clinicOptions?: string[]; // Added for clinic selection
  slots?: Slot[];
  doctors?: DoctorData[];
  uiComponent?: { type: string; data?: any };


  // Legacy/Other
  appointmentCard?: AppointmentCardData;
  spokenPrompt?: string;
  spokenSlotPrompt?: string;
}

export interface TokenUsage {
  promptTokenCount?: number;
  promptTokensDetails?: any[];
  responseTokenCount?: number;
  responseTokensDetails?: any[];
  totalTokenCount?: number;
}

export interface LanguageFromApi {
  name?: string;
  language_name?: string;
  language_native_name: string;
  language_code: string;
}

export interface ClinicDetails {
  clinic_id: string; // From URL
  clinic_target_id: number;
  clinic_name: string;
  clinic_phone_number: string;
  languages?: LanguageFromApi[];
}

// --- Component Props & Domain Types ---

export type IdentityStage = 'contact' | 'otp' | 'patient_selection' | 'profile_confirm' | 'ready';

export interface UserIdentityData {
  name: string;
  contactType: 'phone' | 'email';
  phone: string;
  email: string;
  dob: string;
  gender: string;
  latitude: number | null;
  longitude: number | null;
  address?: string; // Added address
  isExistingUser: boolean;
}

export interface Patient {
  name: string;
  dob: string;
  gender: string;
  phone: string;
  latitude?: number;
  longitude?: number;
  address?: string; // Added address
}

export interface IdentificationFormProps {
  onComplete: (data: UserIdentityData) => void;
  selectedLanguage: string;
  color?: string;
  doctorName?: string;
  clinicName?: string;
  contactMode?: 'phone' | 'email' | 'both';
  askAddress?: boolean;
  playAudioUrl?: (url: string) => Promise<void>;
}

export interface NetworkStatusBannerProps {
  isOnline: boolean;
  show: boolean;
}

export interface BookingDetails {
  doctorName: string;
  clinicName: string;
  date: string;
  time: string;
}

export interface BookingTicketModalProps {
  details: BookingDetails;
  patientDetails: UserIdentityData; // reusing UserIdentityData as it matches well
  onConfirm: () => void;
  onCancel: () => void;
  onDone: () => void;
  status: 'idle' | 'loading' | 'success' | 'error' | 'unavailable';
  color: string;
}

export interface BookingPayload {
  doctor_id: string;
  selected_date: string;
  selected_time: string;
  selected_consultation_object: any;
  patient_form_data: {
    name: string;
    dob: string;
    gender: string;
    email: string;
    phone: string;
    contactType: string;
    language: string;
    consent: boolean;
    address?: string; // Added
    latitude?: number | null; // Added
    longitude?: number | null; // Added
  };
  user_id: string;
  clinic_id?: string;
  clinic_target_id?: string;
  clinic_name?: string;
  clinic_phone_number?: string;
}

export interface BookingResponse {
  status_code: number;
  message?: string;
  audio_base64?: string;
  audio_url?: string; // S3 Signed URL for audio
}

export interface AppointmentCardData {
  doctorName: string;
  clinicName: string;
  distance: string;
  time: string;
  date: string;
}

export interface DoctorCardProps {
  doctor: DoctorData;
  onBook: (doctorName: string) => void;
  onKnowMore: (doctorLink: string) => void;
  isSessionReady?: boolean;
  isBookingInProgress?: boolean;
  color?: string;
}

export interface MessageBubbleProps {
  message: ChatMessage;
  isThinking?: boolean;
  isPartial?: boolean;
  onOptionSelect: (option: string) => void;
  onSlotSelect: (slot: any) => void; // Updated to any for slot object
  sendTextMessage: (text?: string) => void;
  date: Date;
  doctorName?: string;
  onBookDoctor: (doctorName: string) => void;
  isSessionReady: boolean;
  isBookingInProgress: boolean;
  isInteractionDisabled: boolean;
  resetKey: number;
  unavailableSlots?: string[];
  color?: string; // Doctor Grid Color
  language?: string; // Language for UI translations
}

export interface AppointmentCardProps {
  slots: Slot[];
  onSelect: (slot: any) => void;
  color?: string;
  unavailableSlots?: string[];
  language?: string; // Added language
}

export interface OptionsDisplayProps {
  options: string[];
  onSelect: (option: string) => void;
  slots?: Slot[];
  doctors?: DoctorData[];
  onOptionSelect?: (option: string) => void;
  onSlotSelect?: (slot: any) => void;
  onDoctorBook?: (doctorName: string) => void;
  onDoctorKnowMore?: (link: string) => void;
  isSessionReady?: boolean;
  isBookingInProgress?: boolean;
  color?: string;
  language?: string; // Added language
}

export interface UserDetailsModalProps {
  setShowUserNameModals: (show: boolean) => void;
}

export interface VoiceWaveProps {
  isRecording: boolean;
  stopRecording: () => void;
  isUserSpeaking?: boolean;
  isBotSpeaking?: boolean;
  isThinking?: boolean;
  amplitude?: number; // Optional prop for controlling wave height
  color?: string;
}

// --- Hook Props ---

export interface UseBookingProps {
  patientFormDataRef: React.MutableRefObject<any>;
  selectedLanguage: string;
  sessionIdRef: React.MutableRefObject<string | null>;
  playAudioChunk: (buffer: ArrayBuffer) => void;
  updateError: (msg: string) => void;
  updateStatus: (msg: string) => void;
  isAudioReady: boolean;
  setIsAwaitingTurn: (val: boolean) => void;
  setIsBotThinking: (val: boolean) => void;
  sendTextMessage: (text: string) => void;
  setTranscriptionHistory: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onUserInteraction: () => void;
  clinicDetails: ClinicDetails | null;
  clearAudioQueue: () => void;
  playAudioUrl: (url: string) => Promise<void>;
  stopCurrentAudioRef: React.MutableRefObject<(() => void) | null>;
}

export interface UseAudioSessionProps {
  onSilence: () => void;
  onSpeechDetected: () => void;
  sendBufferedAudio: (chunk: Uint8Array[]) => void;
  onPlaybackComplete: () => void;
}

export interface UseSessionWebSocketProps {
  sessionIdRef: React.MutableRefObject<string | null>;
  patientFormDataRef: React.MutableRefObject<any>;
  transcriptionHistory: ChatMessage[];
  setTranscriptionHistory: React.Dispatch<React.SetStateAction<ChatMessage[]>>;

  // Audio
  isRecordingRef: React.MutableRefObject<boolean>;
  stopRecording: (reason: 'user_stop' | 'silence' | 'ai_interrupt') => void;
  startRecording: () => void;
  playAudioChunk: (buffer: ArrayBuffer) => void;
  playAudioUrl: (url: string) => Promise<void>;
  clearAudioQueue: () => void;

  // UI / Status
  setIsAwaitingTurn: (val: boolean) => void;
  setIsBotThinking: (val: boolean) => void;
  setIsUIInteractionActive: (val: boolean) => void;
  isUIInteractionActiveRef: React.MutableRefObject<boolean>;
  updateStatus: (msg: string) => void;
  updateError: (msg: string) => void;

  // Booking / UI Data
  isBookingModalOpenRef: React.MutableRefObject<boolean>;
  bookingStatusRef: React.MutableRefObject<'idle' | 'loading' | 'success' | 'error' | 'unavailable'>;
  currentModelMessageIdRef: React.MutableRefObject<string | null>;
  currentUserMessageIdRef: React.MutableRefObject<string | null>;
  consultationTypesRef: React.MutableRefObject<any[]>;
  slotsRef: React.MutableRefObject<any[]>;

  // Updates
  setActiveBookingDetails: (details: any) => void;
  setFormColor: (color: string) => void;
  setBookingStatus: (status: any) => void;
  setIsBookingModalOpen: (val: boolean) => void;

  // Callbacks
  updateUIMessage: (history: ChatMessage[], index: number, uiData: any) => ChatMessage[];
  onBackendTurnComplete: (hasReceivedAudio: boolean) => void;
  setLastTurnUsage: (usage: TokenUsage | null) => void;
  setCumulativeCostINR: React.Dispatch<React.SetStateAction<number>>;
  setCumulativeInputTokens: React.Dispatch<React.SetStateAction<number>>;
  setCumulativeOutputTokens: React.Dispatch<React.SetStateAction<number>>;
  setCumulativeTotalTokens: React.Dispatch<React.SetStateAction<number>>;

  // Ident/Language
  showIdentificationModal: boolean;
  showLanguageModal: boolean;
  selectedConsultationType: string;

  // Activity
  lastActivityTimeRef: React.MutableRefObject<number>;
  isConversationActiveRef: React.MutableRefObject<boolean>;
  hasUserInteractedRef: React.MutableRefObject<boolean>;
  isDeliberateCloseRef: React.MutableRefObject<boolean>;
}

export interface ConfigSchema {
  clinic_id?: string;
  languages?: string[];
  gradient?: string;
  title?: string;
  contact_mode?: 'phone' | 'email' | 'both';
  ask_address?: boolean | string;
}


export interface DoctorGridProps {
  doctors: DoctorData[];
  onBook: (doctorName: string) => void;
  onKnowMore: (doctorLink: string) => void;
  isSessionReady?: boolean;
  isBookingInProgress?: boolean;
  color?: string;
}

export interface LanguageModalProps {
  onLanguageSelect: (language: string) => void;
  allowedLanguages?: string[];
  title?: string;
  gradient?: string;
  themeName?: string;
}

export interface LocationMapProps {
  selectedPos: { lat: number, lng: number } | null;
  setSelectedPos: (pos: { lat: number, lng: number } | null) => void;
  defaultCenter: { lat: number; lng: number };
}

export interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLocation: (lat: number, lng: number, address?: string) => void;
  gradient?: string;
}
