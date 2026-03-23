import React, { useState, useRef, useEffect, useCallback, MutableRefObject, Dispatch, SetStateAction } from 'react';
import { bookAppointment } from '../repositories/bookingRepository';
import { base64ToArray } from '../services/audioService';
import { ChatMessage, UseBookingProps } from '../domain/types';
import logger from '../lib/logger';

export const useBooking = ({
    patientFormDataRef,
    selectedLanguage,
    sessionIdRef,
    playAudioChunk, // Updated
    updateError,
    updateStatus,
    isAudioReady,
    setIsAwaitingTurn,
    setIsBotThinking,
    sendTextMessage,
    setTranscriptionHistory,
    clinicDetails,
    onUserInteraction,
    playAudioUrl,
    clearAudioQueue,
    stopCurrentAudioRef
}: UseBookingProps) => {
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [activeBookingDetails, setActiveBookingDetails] = useState<any>(null);
    const [bookingStatus, setBookingStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'unavailable'>('idle');
    const [hasSelectedDoctor, setHasSelectedDoctor] = useState(false);
    const [selectionResetKey, setSelectionResetKey] = useState(0);
    const [formColor, setFormColor] = useState('from-brand-start to-brand-end');
    const [selectedDoctorName, setSelectedDoctorName] = useState<string>('Default Doctor');

    const [unavailableSlots, setUnavailableSlots] = useState<string[]>([]);

    const bookingStatusRef = useRef<'idle' | 'loading' | 'success' | 'error' | 'unavailable'>('idle');
    const isBookingModalOpenRef = useRef(false);

    // Sync refs
    useEffect(() => { bookingStatusRef.current = bookingStatus; }, [bookingStatus]);
    useEffect(() => { isBookingModalOpenRef.current = isBookingModalOpen; }, [isBookingModalOpen]);

    const handleBookDoctor = useCallback((doctorName: string) => {
        logger.info(`useBooking: User selected doctor: ${doctorName}`);
        if (!isAudioReady) {
            logger.warn("useBooking: Audio not ready, cannot book yet.");
            updateStatus("Please start the session first.");
            return;
        }
        // Stop any background audio (e.g. "Welcome...")
        clearAudioQueue();
        stopCurrentAudioRef.current?.();

        setIsAwaitingTurn(true); setIsBotThinking(true); setHasSelectedDoctor(true);
        setSelectedDoctorName(doctorName);
        sendTextMessage(`I'd like to book an appointment with ${doctorName}.`);
    }, [isAudioReady, updateStatus, setIsAwaitingTurn, setIsBotThinking, sendTextMessage, clearAudioQueue]);

    const handleFinalBooking = useCallback(async () => {
        if (!activeBookingDetails) {
            logger.warn("useBooking: handleFinalBooking called but activeBookingDetails is null.");
            return;
        }
        logger.info("useBooking: Initiating final booking.", activeBookingDetails);
        setBookingStatus('loading');

        const payload = {
            // Support both snake_case (from Backend Tool) and camelCase (legacy Frontend)
            doctor_id: activeBookingDetails.doctor_id || activeBookingDetails.doctorId,
            selected_date: activeBookingDetails.selected_date || activeBookingDetails.date,
            selected_time: activeBookingDetails.selected_time || activeBookingDetails.time,
            selected_consultation_object: activeBookingDetails.selected_consultation_object || activeBookingDetails.consultationObject || {},

            patient_form_data: {
                ...patientFormDataRef.current,
                language: selectedLanguage,
                address: patientFormDataRef.current.address, // Explicitly add address
                latitude: patientFormDataRef.current.latitude, // Explicitly add latitude
                longitude: patientFormDataRef.current.longitude // Explicitly add longitude
            },
            user_id: sessionIdRef.current || "",
            clinic_id: clinicDetails?.clinic_id,
            clinic_target_id: clinicDetails?.clinic_target_id ? String(clinicDetails.clinic_target_id) : undefined,
            clinic_name: clinicDetails?.clinic_name,
            clinic_phone_number: clinicDetails?.clinic_phone_number
        };

        try {
            const result = await bookAppointment(payload);
            if (result.status_code === 200) {
                logger.info("useBooking: Booking successful.");
                setBookingStatus('success');

                // Update details with appointment ID from backend
                if (result.appointment_id) {
                    setActiveBookingDetails((prev: any) => ({
                        ...prev,
                        appointmentId: result.appointment_id
                    }));
                }

                // Stop any previous audio (e.g. "Please confirm...")
                clearAudioQueue();
                stopCurrentAudioRef.current?.();

                if (result.audio_url) {
                    try {
                        console.log("Playing Booking Success Audio (URL)...");
                        await playAudioUrl(result.audio_url);
                    } catch (e) {
                        logger.error("useBooking: Failed to play audio URL", e);
                    }
                } else if (result.audio_base64) {
                    try {
                        console.log("Playing Booking Success Audio (Static Bytes)...");
                        const rawData = base64ToArray(result.audio_base64);
                        const audioData = rawData instanceof Uint8Array ? rawData : new Uint8Array(rawData);
                        playAudioChunk(audioData.buffer);
                    } catch (audioErr) {
                        logger.error("useBooking: Failed to play confirmation audio:", audioErr);
                    }
                }
            } else if (result.status_code === 1000) {
                logger.warn("useBooking: Slot unavailable (1000).");
                setBookingStatus('unavailable');
                if (activeBookingDetails.time) {
                    setUnavailableSlots(prev => [...prev, activeBookingDetails.time]);
                }
            } else {
                logger.error("useBooking: Booking failed (non-200 status).", result);
                setBookingStatus('error');
                updateError("Booking failed. Please try again.");
            }
        } catch (e) {
            logger.error("useBooking: Connection error during booking.", e);
            console.error(e);
            setBookingStatus('error');
            updateError("Connection error during booking.");
        }
    }, [activeBookingDetails, patientFormDataRef, selectedLanguage, sessionIdRef, playAudioChunk, updateError, clinicDetails]);

    const handleModalClose = useCallback(() => {
        onUserInteraction(); // Update activity to prevent watchdog timeout
        logger.info("useBooking: Closing booking modal.");
        clearAudioQueue();
        stopCurrentAudioRef.current?.();
        setIsBookingModalOpen(false);
        setActiveBookingDetails(null);
        setSelectionResetKey((prev: number) => prev + 1);
        // setSelectedDoctorName('Default Doctor'); // Optional: reset if needed

        setIsBotThinking(false);
        setIsAwaitingTurn(false);
        setTranscriptionHistory((prev: ChatMessage[]) => {
            const lastMsg = prev[prev.length - 1];
            if (lastMsg?.role === 'user' && (lastMsg.text?.includes("confirm my booking") || lastMsg.text?.includes("book an appointment"))) {
                return prev.slice(0, -1);
            }
            return prev;
        });
    }, [setTranscriptionHistory, setIsBotThinking, setIsAwaitingTurn]);

    const resetBookingState = useCallback(() => {
        logger.info("useBooking: Resetting booking state.");
        setBookingStatus('idle');
        setHasSelectedDoctor(false);
        setIsBookingModalOpen(false);
        setActiveBookingDetails(null);
        setSelectedDoctorName('Default Doctor');
        setUnavailableSlots([]);
    }, []);

    return {
        isBookingModalOpen,
        activeBookingDetails,
        bookingStatus,
        hasSelectedDoctor,
        selectedDoctorName, // EXPORTED
        selectionResetKey,
        formColor,
        isBookingModalOpenRef,
        bookingStatusRef,
        unavailableSlots,
        handleBookDoctor,
        handleFinalBooking,
        handleModalClose,
        resetBookingState,
        setIsBookingModalOpen,
        setActiveBookingDetails,
        setBookingStatus,
        setHasSelectedDoctor,
        setFormColor,
        setSelectedDoctorName
    };
};
