import React, { useState } from 'react';
import AppointmentCard from './AppointmentCard';
import DoctorGrid from './DoctorGrid';
import { OptionsDisplay } from './OptionsDisplay';
import { cn } from '../../lib/utils';
import { ChatMessage, MessageBubbleProps } from '../../domain/types';
import { getRandomColor, LARGE_FONT_LANGUAGES, LANGUAGE_ISO_MAP } from '../../domain/constants';
import { getUiTranslation } from '../../domain/ui-translations';

export function MessageBubble({
    message,
    isPartial = false,
    onOptionSelect,
    onSlotSelect,
    sendTextMessage,
    date,
    doctorName,
    onBookDoctor,
    isSessionReady,
    isBookingInProgress,
    isInteractionDisabled,
    resetKey,
    unavailableSlots = [],
    color,
    language
}: MessageBubbleProps) {

    const [cardColor, setCardColor] = useState(getRandomColor());

    if (message.role === 'user') { if (!message.text?.trim()) return null; return null; }

    if (message.role === 'model') {
        const handleSlotSelect = (slot: any) => {
            if (slot) {
                onSlotSelect(slot);
                // setCardColor(getRandomColor());
            }
        };

        if (!message.text?.trim() && !message.slots?.length && !message.consultationOptions?.length && !message.doctors?.length) { if (isPartial) return null; return null; }

        const disabledClass = isInteractionDisabled ? "opacity-50 pointer-events-none grayscale" : "opacity-100";
        const currentLang = language || "English";
        const currentIso = LANGUAGE_ISO_MAP[currentLang.toLowerCase()] || "en";
        const isLargeFont = LARGE_FONT_LANGUAGES.includes(currentIso);

        return (
            <div className="flex w-full justify-start">
                <div className="flex flex-col items-start gap-2 w-full max-w-md">
                    {message.text?.trim() && (
                        <>
                            <div className="flex justify-start mb-1">
                                <div className="max-w-[85%]">
                                    <div className="bg-white rounded-lg rounded-tl-none shadow-sm px-3 py-2">
                                        <p className={cn("text-gray-900 leading-relaxed whitespace-pre-line", isLargeFont ? "text-base font-medium" : "text-sm")}>{message.text.trim()}</p>
                                        <p className="text-xs text-gray-500 mt-1 text-right">15:23</p>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                    <div className={disabledClass}>
                        {(!isPartial || message.clinicOptions) && message.clinicOptions && message.clinicOptions.length > 0 && (
                            <div className="w-full mb-3">
                                <p className="text-xs text-slate-500 font-semibold mb-2 ml-1 uppercase tracking-wide">
                                    {getUiTranslation(currentLang, "select_clinic")}
                                </p>
                                <OptionsDisplay options={message.clinicOptions} onSelect={onOptionSelect} color={color} language={currentLang} />
                            </div>
                        )}
                        {(!isPartial || message.consultationOptions) && message.consultationOptions && message.consultationOptions.length > 0 && (
                            <OptionsDisplay options={message.consultationOptions} onSelect={onOptionSelect} color={color} language={currentLang} />
                        )}
                    </div>
                    <div className={cn("w-full pt-2", disabledClass)}>
                        {(!isPartial || message.doctors) && message.doctors && message.doctors.length > 0 && (
                            <DoctorGrid doctors={message.doctors} onBook={onBookDoctor} onKnowMore={() => { }} isSessionReady={isSessionReady} isBookingInProgress={isBookingInProgress} color={color} language={currentLang} />
                        )}
                    </div>
                    <div className={disabledClass}>
                        {(!isPartial || message.slots) && message.slots && message.slots.length > 0 && (
                            <div className="w-full mb-3">
                                <p className="text-xs text-slate-500 font-semibold mb-2 ml-1 uppercase tracking-wide">
                                    {getUiTranslation(currentLang, "select_slot")}
                                </p>
                                <AppointmentCard key={`${message.id}-${resetKey}`} slots={message.slots} onSelect={handleSlotSelect} color={color || cardColor} unavailableSlots={unavailableSlots} language={currentLang} />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }
    return null;
}