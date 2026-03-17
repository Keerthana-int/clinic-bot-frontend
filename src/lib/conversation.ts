export interface Slot {
  clinic_name: string;
  best_available_slot: string;
  distance_km: number | string;
}

export interface AppointmentCardData {
  doctorName: string;
  clinicName: string;
  distance: string;
  time: string;
  date: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  text?: string;
  isPartial?: boolean;
  
  // Custom UI elements
  consultationOptions?: string[];
  slots?: Slot[];
  appointmentCard?: AppointmentCardData;
  spokenPrompt?: string; // Used by original MessageBubble
  spokenSlotPrompt?: string; // Used by original MessageBubble
}