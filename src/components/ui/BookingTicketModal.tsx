import React, { useState } from 'react';
// Trigger hot reload for new translation keys
import { User, X, Hospital, CalendarCheck, Clock, Loader2, AlertCircle, CheckCircle2, MapPin, CalendarDays, Smartphone, Mail } from 'lucide-react';
import { Button } from '../ui/button'; // Adjust import path if needed, assuming it's in the same 'ui' folder or parent
import { cn } from '../../lib/utils';

import { FORM_CONFIG, ENV, LANGUAGE_ISO_MAP, LARGE_FONT_LANGUAGES } from '../../domain/constants';
import { BookingTicketModalProps } from '../../domain/types';
import translations from '../../domain/translations.json';
import { useMemo } from 'react';

// --- BOOKING TICKET MODAL ---
export function BookingTicketModal({
    details,
    patientDetails,
    onConfirm,
    onCancel,
    onDone,
    status,
    color,
    language
}: BookingTicketModalProps) {
    const currentLanguageKey = useMemo(() => {
        const iso = LANGUAGE_ISO_MAP[(language || 'english').toLowerCase()] || 'en';
        return (translations as any)[iso] ? iso : 'en';
    }, [language]);
    const isLargeFont = LARGE_FONT_LANGUAGES.includes(currentLanguageKey);
    const t = (translations as any)[currentLanguageKey];
    const en = (translations as any)['en'];
    const getText = (key: string) => t[key] || en[key] || key;

    const gradientAccent = color || 'from-brand-start to-brand-end';

    // Ensure we don't apply conflicting gradient directions if color includes them
    const isFullClass = color?.includes('bg-gradient');
    const bgClass = isFullClass ? color : `bg-gradient-to-r ${gradientAccent}`;
    const iconBgClass = isFullClass ? color?.replace('bg-gradient-to-r', 'bg-gradient-to-br') : `bg-gradient-to-br ${gradientAccent}`;
    const isSuccess = status === 'success';
    const isLoading = status === 'loading';
    const isError = status === 'error';
    const isUnavailable = status === 'unavailable';

    // --- RETRY LOGIC ---
    const [retryCount, setRetryCount] = useState(0);
    const MAX_RETRIES = FORM_CONFIG.MAX_BOOKING_RETRIES;

    const handleRetry = () => {
        setRetryCount(prev => prev + 1);
        onConfirm();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
            <div className={cn(
                'relative w-full max-w-sm max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-2xl shadow-3xl',
                'bg-gray-950/95 backdrop-blur-xl border border-white/10',
                'transition-all duration-500 ease-in-out',
                '[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent',
                '[&::-webkit-scrollbar-thumb]:bg-white/20 hover:[&::-webkit-scrollbar-thumb]:bg-white/30 [&::-webkit-scrollbar-thumb]:rounded-full'
            )}>

                {/* 1. CONFIRMATION STATE (Review & Book) */}
                {!isSuccess && !isLoading && !isError && !isUnavailable && (
                    <>
                        {/* Header */}
                        <div className={cn("p-6 relative", bgClass)}>
                            <div className="absolute inset-0 bg-black/10"></div>
                            {/* Close allowed only in review state */}
                            <button onClick={onCancel} className="absolute right-4 top-4 text-white/60 hover:text-white transition-colors z-20"><X className="h-5 w-5" /></button>
                            <div className="relative z-10 flex items-start justify-between mt-2">
                                <div>
                                    <p className={cn("text-white/70 uppercase font-bold tracking-wider mb-0.5", isLargeFont ? "text-xs" : "text-[10px]")}>{getText('review')}</p>
                                    <h4 className="text-xl font-bold text-white leading-tight">{getText('bookingDetails')}</h4>
                                    <p className={cn("text-white/80 mt-1", isLargeFont ? "text-sm" : "text-xs")}>{getText('forText')} <span className="font-bold">{details.doctorName}</span></p>
                                </div>
                                <div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/30 shadow-lg"><User className="h-5 w-5 text-white" /></div>
                            </div>
                        </div>

                        {/* Divider */}
                        <div className="relative h-4 bg-gray-950/20 w-full flex items-center justify-between px-1">
                            <div className="w-3 h-4 bg-gray-950 rounded-r-full -ml-2"></div>
                            <div className="flex-1 border-t border-white/10 mx-1"></div>
                            <div className="w-3 h-4 bg-gray-950 rounded-l-full -mr-2"></div>
                        </div>

                        {/* Body */}
                        <div className="p-6 bg-black/20">
                            <div className="flex gap-4 items-center mb-6 p-3 bg-white/5 rounded-xl border border-white/5">
                                <div className={cn("h-10 w-10 rounded-full flex items-center justify-center shrink-0 shadow-lg", iconBgClass)}><Hospital className="h-5 w-5 text-white" /></div>
                                <div>
                                    <p className={cn("text-white/50 uppercase font-semibold tracking-wider mb-0.5", isLargeFont ? "text-xs" : "text-[10px]")}>{getText('clinic')}</p>
                                    <p className={cn("font-medium text-white leading-snug", isLargeFont ? "text-base" : "text-sm")}>{details.clinicName}</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 mt-4">
                                <div className="bg-white/5 rounded-xl p-3 border border-white/5 flex flex-col justify-center items-center transition-colors hover:bg-white/10 group">
                                    <div className="flex items-center gap-1.5 mb-1.5"><div className={cn("p-1.5 rounded-full", iconBgClass)}><CalendarCheck className="h-3.5 w-3.5 text-white" /></div><span className={cn("text-white/50 uppercase font-bold tracking-wide", isLargeFont ? "text-xs" : "text-[10px]")}>{getText('date')}</span></div>
                                    <p className={cn("font-semibold text-white text-center", isLargeFont ? "text-base" : "text-sm")}>{details.date}</p>
                                </div>
                                <div className="bg-white/5 rounded-xl p-3 border border-white/5 flex flex-col justify-center items-center transition-colors hover:bg-white/10 group">
                                    <div className="flex items-center gap-1.5 mb-1.5"><div className={cn("p-1.5 rounded-full", iconBgClass)}><Clock className="h-3.5 w-3.5 text-white" /></div><span className={cn("text-white/50 uppercase font-bold tracking-wide", isLargeFont ? "text-xs" : "text-[10px]")}>{getText('time')}</span></div>
                                    <p className={cn("font-semibold text-white text-center", isLargeFont ? "text-base" : "text-sm")}>{details.time}</p>
                                </div>
                            </div>
                            <Button onClick={onConfirm} className={cn("w-full h-11 rounded-xl font-bold text-sm text-white shadow-lg mt-6 transition-all duration-300 hover:scale-[1.01] active:scale-95", bgClass)}>
                                {getText('confirmAndBookAppointment')}
                            </Button>
                        </div>
                    </>
                )}

                {/* 2. LOADING STATE */}
                {isLoading && (
                    <div className="flex flex-col gap-5 items-center justify-center py-12 px-6 min-h-[300px]">
                        <Loader2 className="h-12 w-12 text-white animate-spin" />
                        <div className="text-center space-y-1">
                            <h3 className="text-lg font-semibold text-white">{getText('processing')}</h3>
                            <p className="text-xs text-white/60">{getText('pleaseWaitConfirming')}</p>
                        </div>
                    </div>
                )}

                {/* 3. ERROR STATE (3 Retries then Exit) */}
                {isError && (
                    <div className="flex flex-col gap-5 items-center justify-center py-12 px-6 min-h-[300px]">
                        <div className="h-16 w-16 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
                            <AlertCircle className="h-8 w-8 text-red-400" />
                        </div>
                        <div className="text-center space-y-1">
                            <h3 className="text-lg font-semibold text-white">{getText('bookingFailed')}</h3>
                            <p className="text-xs text-white/60">
                                {retryCount < MAX_RETRIES
                                    ? getText('connectionInterruption')
                                    : getText('maxAttemptsReached')}
                            </p>
                        </div>

                        <div className="w-full mt-4">
                            {retryCount < MAX_RETRIES ? (
                                <Button onClick={handleRetry} className="w-full h-10 bg-white text-black hover:bg-white/90 font-bold rounded-lg shadow-md">
                                    <span className={isLargeFont ? "text-sm" : "text-xs"}>{getText('retryText')} ({retryCount + 1}/{MAX_RETRIES})</span>
                                </Button>
                            ) : (
                                <Button onClick={onDone} className="w-full h-10 bg-red-500 hover:bg-red-600 text-white font-bold rounded-lg shadow-md">
                                    <span className={isLargeFont ? "text-sm" : "text-xs"}>{getText('endSession')}</span>
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {/* 4. UNAVAILABLE STATE */}
                {isUnavailable && (
                    <div className="flex flex-col gap-5 items-center justify-center py-12 px-6 min-h-[300px]">
                        <div className="h-16 w-16 rounded-full bg-orange-500/10 flex items-center justify-center border border-orange-500/20 shadow-[0_0_20px_rgba(249,115,22,0.1)]">
                            <AlertCircle className="h-8 w-8 text-orange-400" />
                        </div>
                        <div className="text-center space-y-1">
                            <h3 className="text-lg font-semibold text-white">{getText('slotUnavailable')}</h3>
                            <p className="text-xs text-white/60">{getText('slotTaken')}</p>
                        </div>
                        <div className="w-full mt-4">
                            <Button onClick={onCancel} className="w-full h-10 bg-white text-black hover:bg-white/90 text-xs font-bold rounded-lg shadow-md">
                                {getText('changeSlot')}
                            </Button>
                        </div>
                    </div>
                )}

                {/* 5. SUCCESS STATE (With Patient Details) */}
                {isSuccess && (
                    <>
                        <div className={cn("p-5 relative", bgClass)}>
                            <div className="absolute inset-0 bg-black/10"></div>
                            <div className="relative z-10 flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] text-white/70 uppercase font-bold tracking-wider mb-0.5">{getText('bookingConfirmed')}</p>
                                    <h4 className="text-lg font-bold text-white leading-tight">{details.doctorName}</h4>
                                </div>
                                <div className="h-9 w-9 rounded-full flex items-center justify-center border border-white/30"><CheckCircle2 className="h-5 w-5 text-white/90" /></div>
                            </div>
                        </div>

                        <div className="relative h-4 bg-gray-950/20 w-full flex items-center justify-between px-1">
                            <div className="w-3 h-4 bg-gray-950 rounded-r-full -ml-2"></div>
                            <div className="flex-1 border-t border-white/10 mx-1"></div>
                            <div className="w-3 h-4 bg-gray-950 rounded-l-full -mr-2"></div>
                        </div>

                        <div className="p-6 bg-black/20">

                            {/* Clinic Details */}
                            <div className="flex gap-4 items-center mb-6 p-3 bg-white/5 rounded-xl border border-white/5">
                                <div className={cn("h-10 w-10 rounded-full flex items-center justify-center shrink-0 shadow-lg", iconBgClass)}><MapPin className="h-5 w-5 text-white" /></div>
                                <div>
                                    <p className="text-[10px] text-white/50 uppercase font-semibold tracking-wider mb-0.5">{getText('clinic')}</p>
                                    <p className="text-xs font-medium text-white leading-snug">{details.clinicName}</p>
                                </div>
                            </div>

                            {/* Schedule Grid */}
                            <div className="grid grid-cols-2 gap-3 mb-6">
                                <div className="bg-white/5 rounded-xl p-3 border border-white/5 flex flex-col justify-center items-center">
                                    <div className="flex items-center gap-1.5 mb-1.5"><CalendarCheck className="h-4 w-4 text-[#1ABFD2]" /><span className="text-[10px] text-white/50 uppercase font-bold tracking-wide">{getText('date')}</span></div>
                                    <p className="text-sm font-semibold text-white text-center">{details.date}</p>
                                </div>
                                <div className="bg-white/5 rounded-xl p-3 border border-white/5 flex flex-col justify-center items-center">
                                    <div className="flex items-center gap-1.5 mb-1.5"><Clock className="h-4 w-4 text-[#1ABFD2]" /><span className="text-[10px] text-white/50 uppercase font-bold tracking-wide">{getText('time')}</span></div>
                                    <p className="text-sm font-semibold text-white text-center">{details.time}</p>
                                </div>
                            </div>

                            {/* Patient Details Section */}
                            <div className="pt-4 border-t border-white/10">
                                <p className={cn("text-white/40 uppercase font-bold tracking-wider mb-3", isLargeFont ? "text-xs" : "text-[10px]")}>{getText('patientDetails')}</p>
                                <div className="space-y-3 bg-white/5 rounded-xl p-3 border border-white/5">
                                    <div className="flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2 text-white/50">
                                            <User className="h-3.5 w-3.5" />
                                            <span>{getText('nameText')}</span>
                                        </div>
                                        <span className="font-medium text-white">{patientDetails.name}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2 text-white/50">
                                            <CalendarDays className="h-3.5 w-3.5" />
                                            <span>{getText('dobGender')}</span>
                                        </div>
                                        <span className="font-medium text-white">{patientDetails.dob} ({patientDetails.gender})</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2 text-white/50">
                                            {patientDetails.contactType === 'email' ? <Mail className="h-3.5 w-3.5" /> : <Smartphone className="h-3.5 w-3.5" />}
                                            <span>{getText('contactText')}</span>
                                        </div>
                                        <span className="font-medium text-white">{patientDetails.phone || patientDetails.email}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 pt-6 border-t border-white/10 text-center">
                                <p className="text-sm font-medium text-white mb-3">{getText('helpDoctorPrepare')}</p>
                                <Button
                                    onClick={() => {
                                        const url = `${ENV.SYMPTOM_COLLECTOR_PATH}?appointment_id=${details.appointmentId || ''}`;
                                        window.open(url, '_blank');
                                        onDone();
                                    }}
                                    className={cn("w-full h-11 rounded-xl font-bold text-sm text-white shadow-lg transition-transform hover:scale-[1.01] active:scale-95 bg-gradient-to-r from-blue-500 to-indigo-600")}
                                >
                                    {getText('shareSymptoms')}
                                </Button>
                                <Button
                                    onClick={onDone}
                                    variant="ghost"
                                    className="w-full mt-3 text-white/60 hover:text-white hover:bg-white/5 text-sm font-semibold"
                                >
                                    {getText('doItLater')}
                                </Button>
                            </div>
                        </div>
                    </>
                )}

            </div>
        </div>
    );
}
