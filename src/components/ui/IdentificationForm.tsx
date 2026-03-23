import { patientRepository } from '../../repositories/patientRepository';
import { URLS, ENV, FORM_CONFIG, INTENT_MAPPING, LANGUAGE_ISO_MAP, COUNTRY_CODES } from '../../domain/constants';
import { IdentityStage, UserIdentityData, Patient, IdentificationFormProps } from '../../domain/types';
import translations from '../../domain/translations.json';

import { useState, useRef, KeyboardEvent, ClipboardEvent, useEffect, useMemo } from 'react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Checkbox } from '../../components/ui/checkbox';
import { cn } from '../../lib/utils';
import {
    Loader2, Phone, User, CalendarDays, Users, ChevronRight, PlayCircle, PlusCircle, ArrowLeft, MapPin, Check, Mic, ChevronDown, MessageCircle, Mail, Map, Search
} from 'lucide-react';
import { useFormAssistant } from '../../hooks/useFormAssistant';
import { LocationPickerModal } from './LocationPickerModal';

// --- CONFIGURATION ---
// --- CONFIGURATION ---
const { OTP_LENGTH } = FORM_CONFIG;

export function IdentificationForm({
    onComplete,
    selectedLanguage,
    color,
    doctorName = 'Doctor',
    clinicName = 'Clinic',
    contactMode = 'phone',
    askAddress = false,
    playAudioUrl
}: IdentificationFormProps) {

    // --- STATE ---
    const [stage, setStage] = useState<IdentityStage>('contact');
    const [loading, setLoading] = useState(false);
    const [locating, setLocating] = useState(false);
    const [error, setError] = useState('');

    // Contact
    const [activeContactType, setActiveContactType] = useState<'phone' | 'email'>(contactMode === 'email' ? 'email' : 'phone');
    const [countryIso, setCountryIso] = useState('IN');
    const [contactValue, setContactValue] = useState('');
    const [isCountryOpen, setIsCountryOpen] = useState(false);
    const countryDropdownRef = useRef<HTMLDivElement>(null);
    const [isMapOpen, setIsMapOpen] = useState(false);

    // OTP
    const [otp, setOtp] = useState<string[]>(new Array(OTP_LENGTH).fill(''));
    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);
    const [resendTimer, setResendTimer] = useState(FORM_CONFIG.RESEND_TIMER_SEC);

    // Sync activeContactType if contactMode changes (optional but good practice)
    useEffect(() => {
        if (contactMode === 'email') setActiveContactType('email');
        else if (contactMode === 'phone') setActiveContactType('phone');
        // if 'both', default to phone or keep current? Let's keep current or default to phone.
    }, [contactMode]);

    // Patient Data
    const [foundPatients, setFoundPatients] = useState<Patient[]>([]);
    const [profileData, setProfileData] = useState({
        name: '',
        dob: '',
        gender: '',
        latitude: null as number | null,
        longitude: null as number | null,
        address: '',
        consent: false
    });

    // --- FORM ASSISTANT ---
    const handleAssistantUpdate = (data: any) => {
        setProfileData(prev => {
            const newData = { ...prev };
            if (data.name) newData.name = data.name;
            if (data.gender) newData.gender = data.gender;
            if (data.dob) newData.dob = data.dob;
            return newData;
        });
    };

    const { isRecording, toggleRecording, playAudioBlob, clearAudioQueue } = useFormAssistant(handleAssistantUpdate);


    // --- DERIVED VALUES ---
    const gradientAccent = color || 'from-brand-start to-brand-end';

    const currentLanguageKey = useMemo(() => {
        const iso = LANGUAGE_ISO_MAP[selectedLanguage.toLowerCase()] || 'en';
        return (translations as any)[iso] ? iso : 'en';
    }, [selectedLanguage]);
    const t = (translations as any)[currentLanguageKey];

    // Current Country Logic
    const currentCountry = useMemo(() => COUNTRY_CODES.find(c => c.country === countryIso) || COUNTRY_CODES[0], [countryIso]);

    // Date Logic
    const [yVal = '', mVal = '', dVal = ''] = profileData.dob ? profileData.dob.split('-') : [];
    const currentYear = new Date().getFullYear();
    const years = useMemo(() => Array.from({ length: 100 }, (_, i) => (currentYear - i).toString()), [currentYear]);

    const months = [
        { value: '01', label: 'Jan' }, { value: '02', label: 'Feb' }, { value: '03', label: 'Mar' },
        { value: '04', label: 'Apr' }, { value: '05', label: 'May' }, { value: '06', label: 'Jun' },
        { value: '07', label: 'Jul' }, { value: '08', label: 'Aug' }, { value: '09', label: 'Sep' },
        { value: '10', label: 'Oct' }, { value: '11', label: 'Nov' }, { value: '12', label: 'Dec' }
    ];

    const days = useMemo(() => {
        const year = parseInt(yVal) || currentYear;
        const month = parseInt(mVal) || 1;
        const daysInMonth = new Date(year, month, 0).getDate();
        return Array.from({ length: daysInMonth }, (_, i) => (i + 1).toString().padStart(2, '0'));
    }, [yVal, mVal, currentYear]);


    // --- STYLES ---
    const formContainerStyles = cn(
        'relative w-full max-w-sm rounded-2xl shadow-3xl',
        'bg-gray-950/95 backdrop-blur-xl border border-white/10',
        'transition-all duration-500 ease-in-out'
    );
    const sleekInputStyles = cn(
        'h-8 pl-9 w-full bg-white/[0.03] border-b border-white/10 rounded-t-md',
        'text-white placeholder:text-white/30 text-xs font-light',
        'focus:border-white/60 focus:bg-white/[0.07] focus:ring-0 focus:outline-none',
        'transition-all duration-300 ease-out disabled:opacity-50'
    );
    const dateSelectStyles = cn(
        'h-8 w-full bg-white/[0.03] border-b border-white/10 rounded-t-md',
        'text-white text-center text-xs font-light appearance-none',
        'focus:border-white/60 focus:bg-white/[0.07] focus:ring-0 focus:outline-none',
        'transition-all duration-300 ease-out disabled:opacity-50 cursor-pointer'
    );
    const iconStyles = "absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40 transition-colors peer-focus:text-white/80";




    // --- HELPERS ---

    const stopAudio = () => {
        clearAudioQueue();
    };

    const getIsoCode = (langName: string) => {
        const lower = langName.toLowerCase();
        return LANGUAGE_ISO_MAP[lower] || 'en';
    };

    const playBackendAudio = async (intent: string) => {
        if (!playAudioUrl) return;
        try {
            const response = await patientRepository.getAudioPrompt(intent, getIsoCode(selectedLanguage), true);

            if (response.url) {
                await playAudioUrl(response.url);
            }
        } catch (e) {
            console.error("Audio Play Error:", e);
        }
    };

    // --- GEOLOCATION HANDLER ---
    const handleDetectLocation = () => {
        if (typeof window !== 'undefined' && !window.isSecureContext && window.location.hostname !== 'localhost') {
            setError("Location requires HTTPS.");
            return;
        }
        if (!navigator.geolocation) {
            setError("Geolocation is not supported.");
            return;
        }
        setLocating(true);
        setError('');

        navigator.geolocation.getCurrentPosition((position) => {
            const { latitude, longitude } = position.coords;
            setProfileData(prev => ({
                ...prev,
                latitude: latitude,
                longitude: longitude
            }));
            setLocating(false);
        }, (err) => {
            console.error(err);
            setLocating(false);
            if (err.code === 1) setError("Location permission denied. Please allow it.");
            else if (err.code === 3) setError("Location request timed out.");
            else setError("Unable to retrieve location.");
        }, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        });
    };


    // --- NAVIGATION ---
    const handleBack = () => {
        stopAudio();
        setError('');

        if (stage === 'otp') {
            setStage('contact');
            setOtp(new Array(OTP_LENGTH).fill(''));
        }
        else if (stage === 'patient_selection') {
            setStage('contact');
            setFoundPatients([]);
        }
        else if (stage === 'profile_confirm') {
            if (foundPatients.length > 0) {
                setStage('patient_selection');
            } else {
                setStage('contact');
                setProfileData({
                    name: '',
                    dob: '',
                    gender: '',
                    latitude: null,
                    longitude: null,
                    address: '',
                    consent: false
                });
            }
        }
    };

    // --- EFFECTS ---

    useEffect(() => {
        // Click outside listener for country dropdown
        const handleClickOutside = (event: MouseEvent) => {
            if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
                setIsCountryOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        stopAudio();
        let timeoutId: NodeJS.Timeout;
        const triggerAudio = () => {
            const intent = INTENT_MAPPING[stage];
            if (intent) {
                if (stage === 'contact') {
                    timeoutId = setTimeout(() => playBackendAudio(intent), 500);
                } else {
                    playBackendAudio(intent);
                }
            }
        };
        triggerAudio();
        return () => {
            stopAudio();
            clearTimeout(timeoutId);
        };
    }, [stage, selectedLanguage]);

    useEffect(() => {
        const otpString = otp.join('');
        if (otpString.length === OTP_LENGTH && stage === 'otp' && !loading) {
            handleVerifyOtp(otpString);
        }
    }, [otp, stage]);

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (stage === 'otp' && resendTimer > 0) {
            timer = setInterval(() => setResendTimer((p) => p - 1), 1000);
        }
        return () => clearInterval(timer);
    }, [stage, resendTimer]);

    useEffect(() => {
        if (stage === 'otp') {
            setTimeout(() => otpInputRefs.current[0]?.focus(), 100);
        }
    }, [stage]);


    // --- HANDLERS ---

    const handleVerifyOtp = async (completeOtp: string) => {
        stopAudio();
        setLoading(true);
        setError('');
        try {
            // --- OTP TEST MODE ---
            if (ENV.OTP_TEST_MODE) {
                if (completeOtp === '1234') {
                    console.log("[Test Mode] Verification SUCCESS (Mock)");
                } else {
                    throw new Error('Invalid Validation Code (Test Mode: use 1234)');
                }
            } else {
                const otpResult = await patientRepository.verifyOtp(completeOtp, contactValue);
                if (otpResult.status !== 'sucess' && otpResult.status !== 'success') {
                    throw new Error('Invalid Verification Code');
                }
            }

            const result = await patientRepository.verifyPatient(contactValue);
            // patientRepository calls /api/verify-patient

            let patientsArray: Patient[] = [];
            if (result.status_code === 200 && result.data) {
                const rawData = Array.isArray(result.data) ? result.data : [result.data];
                patientsArray = rawData
                    .filter((p: any) => p && (p.meta || p.patient_phone_number))
                    .map((p: any) => ({
                        name: p.meta ? `${p.meta.first_name || ''} ${p.meta.last_name || ''}`.trim() : 'Unknown',
                        dob: p.patient_dob || '',
                        gender: p.meta?.gender ? p.meta.gender.charAt(0).toUpperCase() + p.meta.gender.slice(1) : 'Other',
                        phone: p.patient_phone_number || contactValue,
                        latitude: p.meta?.latitude,
                        longitude: p.meta?.longitude
                    }));
            }
            if (patientsArray.length > 0) {
                setFoundPatients(patientsArray);
                setStage('patient_selection');
            } else {
                setFoundPatients([]);
                setStage('profile_confirm');
            }

        } catch (e: any) {
            console.error(e);
            setError('Invalid Verification Code');
            setOtp(new Array(OTP_LENGTH).fill(''));
            otpInputRefs.current[0]?.focus();
        } finally {
            setLoading(false);
        }
    };

    const handleRequestOtp = async () => {
        stopAudio();
        setError('');

        // Strict Validation
        let isValid = false;

        if (activeContactType === 'email') {
            // Email Validation
            isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactValue);
            if (!isValid) {
                setError("Invalid email address.");
                return;
            }
        } else {
            // Phone Validation
            if (currentCountry.code === '+91') {
                // India: Starts with 6-9, 10 digits, not all same digits
                isValid = /^[6-9]\d{9}$/.test(contactValue) && !/^(\d)\1+$/.test(contactValue);
            } else {
                // Generic: 7-15 digits, not all zeros
                isValid = /^\d{7,15}$/.test(contactValue) && !/^0+$/.test(contactValue);
            }
            if (!isValid) {
                setError(currentCountry.code === '+91' ? 'Invalid Indian mobile number.' : 'Invalid phone number.');
                return;
            }
        }

        setLoading(true);
        try {
            // --- OTP TEST MODE ---
            if (ENV.OTP_TEST_MODE) {
                console.log("[Test Mode] OTP Generation Skipped. Enter '1234'.");
                setStage('otp');
                setResendTimer(FORM_CONFIG.RESEND_TIMER_SEC);
                return;
            }

            // TODO: Consider sending currentCountry.code + contactValue to backend for E.164 compliance
            const response = await patientRepository.generateOtp(contactValue, 1, doctorName);
            const data = await response;
            const isSuccess = data && (data.status === 'success' || data.status === 'sucess' || data.status_code === 200);
            if (!isSuccess) throw new Error(data?.message || 'Server failed to send OTP');
            setStage('otp');
            setResendTimer(FORM_CONFIG.RESEND_TIMER_SEC);
        } catch (e: any) {
            console.error("OTP Error:", e);
            setError('Could not send OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        if (value && !/^\d+$/.test(value)) return;
        const newOtp = [...otp];
        newOtp[index] = value.substring(value.length - 1);
        setOtp(newOtp);

        if (value && index < OTP_LENGTH - 1) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleSelectPatient = (patient: Patient | null) => {
        stopAudio();
        if (patient) {
            onComplete({
                name: patient.name,
                contactType: activeContactType,
                phone: activeContactType === 'phone' ? (patient.phone || contactValue) : '',
                email: activeContactType === 'email' ? contactValue : '',
                dob: patient.dob,
                gender: patient.gender,
                latitude: patient.latitude || null,
                longitude: patient.longitude || null,
                address: patient.address || '', // Added address
                isExistingUser: true
            });
        } else {
            setProfileData({ name: '', dob: '', gender: '', latitude: null, longitude: null, address: '', consent: false });
            setStage('profile_confirm');
        }
    };

    const handleStartSession = () => {
        stopAudio();
        if (!profileData.name.trim()) { setError('Name is required'); return; }
        if (!profileData.dob || profileData.dob.length < 10) { setError('Complete Date of Birth required'); return; }
        if (profileData.gender) { /* good */ } else { setError('Gender is required'); return; }
        if (askAddress && (profileData.latitude === null || profileData.longitude === null)) { setError('Location is required. Please capture your location.'); return; }
        if (!profileData.consent) { setError('Please accept the terms'); return; }

        onComplete({
            name: profileData.name,
            contactType: activeContactType,
            phone: activeContactType === 'phone' ? contactValue : '',
            email: activeContactType === 'email' ? contactValue : '',
            dob: profileData.dob,
            gender: profileData.gender,
            latitude: profileData.latitude,
            longitude: profileData.longitude,
            address: profileData.address, // Added address
            isExistingUser: false
        });
    };

    const handleDatePartChange = (part: 'day' | 'month' | 'year', value: string) => {
        const d = part === 'day' ? value : dVal;
        const m = part === 'month' ? value : mVal;
        const y = part === 'year' ? value : yVal;
        const newDob = `${y}-${m}-${d}`;
        setProfileData(prev => ({ ...prev, dob: newDob }));
    };

    const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) otpInputRefs.current[index - 1]?.focus();
    };

    const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const data = e.clipboardData.getData('text').trim().slice(0, OTP_LENGTH);
        if (!/^\d+$/.test(data)) return;
        const newOtp = data.split('');
        while (newOtp.length < OTP_LENGTH) newOtp.push('');
        setOtp(newOtp);
        const focusIndex = Math.min(data.length, OTP_LENGTH - 1);
        otpInputRefs.current[focusIndex]?.focus();
    };


    return (
        <div className="w-full max-w-sm flex flex-col items-center relative z-50 mx-auto">
            <div className={cn("h-1 w-full rounded-t-full bg-gradient-to-r mb-[-1px] relative z-10 opacity-80 blur-[1px]", gradientAccent)}></div>

            <div className={formContainerStyles}>
                {/* Header */}
                <div className="relative overflow-hidden px-4 pt-4 pb-2">
                    <div className={cn("absolute -top-[100px] -left-[50px] h-[200px] w-[200px] rounded-full bg-gradient-to-br opacity-20 blur-3xl pointer-events-none", gradientAccent)}></div>

                    {/* BACK BUTTON */}
                    {stage !== 'contact' && (
                        <button
                            onClick={handleBack}
                            className="absolute left-4 top-4 z-20 text-white/70 hover:text-white transition-colors bg-black/20 hover:bg-black/40 rounded-full p-1"
                            title={t.goBack}
                            type="button"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                    )}

                    <div className="relative z-10 flex flex-col items-center mb-1">
                        <div className={cn("flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br shadow-lg mb-2", gradientAccent)}>
                            <User className="h-4 w-4 text-white" />
                        </div>
                        <h2 className="text-base font-semibold text-white tracking-tight">{t.patientDetailsTitle}</h2>
                    </div>

                    <p className="relative z-10 text-[11px] text-white/50 leading-tight text-center">
                        {stage === 'contact' ? t.welcomeMessage.replace('{clinicName}', clinicName) :
                            stage === 'otp' ? t.otpMessage :
                                stage === 'patient_selection' ? t.recordsFoundMessage.replace('{clinicName}', clinicName) :
                                    t.newPatientMessage.replace('{clinicName}', clinicName)}
                    </p>
                </div>

                <div className="px-4 pb-4 pt-2">

                    {/* STAGE 1: CONTACT INPUT */}
                    {stage === 'contact' && (
                        <form onSubmit={(e) => { e.preventDefault(); handleRequestOtp(); }} className="flex flex-col gap-3">
                            <div className="mt-2">
                                <Label className="text-[10px] text-white/60 ml-1 mb-1.5 block font-medium uppercase tracking-wider flex items-center gap-1.5">
                                    {activeContactType === 'phone' ? t.mobileNumber : t.emailAddress}
                                    {activeContactType === 'phone' && <img src={`${ENV.BASE_PATH}/image/images-Photoroom.png`} alt="WhatsApp" className="h-8 w-8 object-contain" />}
                                </Label>
                                <div className="relative group flex gap-2">
                                    {activeContactType === 'phone' ? (
                                        <>
                                            {/* Country Code Custom Select */}
                                            <div className="relative" ref={countryDropdownRef}>
                                                <button
                                                    type="button"
                                                    onClick={() => !loading && setIsCountryOpen(!isCountryOpen)}
                                                    className={cn(sleekInputStyles, "w-[4.8rem] px-1 text-center font-medium text-[10px] flex items-center justify-center gap-1 cursor-pointer")}
                                                    disabled={loading}
                                                >
                                                    <span className="truncate">{currentCountry.label}</span>
                                                    <ChevronDown className="h-3 w-3 text-white/50" />
                                                </button>

                                                {isCountryOpen && (
                                                    <div className="absolute top-full left-0 mt-1 w-[160px] max-h-[200px] overflow-y-auto bg-gray-950 border border-white/20 rounded-md shadow-xl z-50">
                                                        {COUNTRY_CODES.map((c) => (
                                                            <div
                                                                key={c.country}
                                                                onClick={() => {
                                                                    setCountryIso(c.country);
                                                                    setIsCountryOpen(false);
                                                                }}
                                                                className={cn(
                                                                    "px-3 py-2 text-[11px] text-white hover:bg-white/10 cursor-pointer flex items-center gap-2 border-b border-white/5 last:border-0",
                                                                    countryIso === c.country && "bg-white/10"
                                                                )}
                                                            >
                                                                <span className="font-medium">{c.label}</span>
                                                                <span className="text-white/40 text-[9px] ml-auto">{c.country}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="relative flex-1">
                                                <Phone className={iconStyles} />
                                                <Input
                                                    value={contactValue}
                                                    onChange={(e) => {
                                                        const val = e.target.value.replace(/\D/g, '');
                                                        setContactValue(val);
                                                        setError('');
                                                    }}
                                                    placeholder={t.numberPlaceholder}
                                                    className={sleekInputStyles}
                                                    disabled={loading}
                                                    maxLength={currentCountry.code === '+91' ? 10 : 15}
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="relative flex-1">
                                            <Mail className={iconStyles} />
                                            <Input
                                                value={contactValue}
                                                onChange={(e) => {
                                                    setContactValue(e.target.value);
                                                    setError('');
                                                }}
                                                placeholder={t.emailPlaceholder}
                                                className={sleekInputStyles}
                                                disabled={loading}
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* TOGGLE LINK IF BOTH MODES ALLOWED */}
                            {contactMode === 'both' && (
                                <div className="flex flex-col gap-2 mt-2">
                                    <div className="flex items-center gap-2">
                                        <div className="h-[1px] flex-1 bg-white/10"></div>
                                        <span className="text-[10px] text-white/30 font-medium">{t.or}</span>
                                        <div className="h-[1px] flex-1 bg-white/10"></div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActiveContactType(prev => prev === 'phone' ? 'email' : 'phone');
                                            setContactValue('');
                                            setError('');
                                        }}
                                        className="text-[11px] text-white/70 hover:text-white transition-colors bg-white/5 hover:bg-white/10 py-1.5 rounded-md border border-white/10"
                                    >
                                        {activeContactType === 'phone' ? t.continueWithEmail : t.continueWithMobile}
                                    </button>
                                </div>
                            )}

                            {error && <p className="text-[10px] text-red-300 text-center">{error}</p>}

                            <Button type="submit" disabled={loading} className={cn("h-8 rounded-lg font-bold text-white text-xs shadow-lg mt-1", `bg-gradient-to-r ${gradientAccent}`)}>
                                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : t.sendCode}
                            </Button>
                        </form>
                    )}

                    {/* STAGE 2: OTP */}
                    {stage === 'otp' && (
                        <div className="flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200 relative z-20">
                            <div className="flex justify-center gap-2" onPaste={handleOtpPaste}>
                                {otp.map((digit, index) => (
                                    <Input
                                        key={index}
                                        ref={(el) => { otpInputRefs.current[index] = el; }}
                                        type="tel"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) => handleOtpChange(index, e.target.value)}
                                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                        disabled={loading}
                                        className={cn(
                                            "w-10 h-12 text-center text-xl font-bold rounded-lg",
                                            "bg-white/10 border-white/20 text-white",
                                            "focus:bg-white/20 focus:border-white/50 focus:ring-1 focus:ring-white/50 focus:outline-none transition-all",
                                            error && "border-red-400 bg-red-400/10"
                                        )}
                                    />
                                ))}
                            </div>

                            {error && <p className="text-[10px] text-red-300 text-center">{error}</p>}

                            <div className="text-center">
                                <p className="text-[10px] text-white/50">
                                    {t.resendIn} {resendTimer > 0 ? `${resendTimer}s` : <button onClick={handleRequestOtp} className="text-white underline hover:text-white/80 transition-colors">{t.resendNow}</button>}
                                </p>
                            </div>
                            {loading && <div className="text-center"><Loader2 className="h-5 w-5 text-white animate-spin mx-auto" /></div>}
                        </div>
                    )}

                    {/* STAGE 2.5: PATIENT SELECTION */}
                    {stage === 'patient_selection' && (
                        <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-right-4 duration-300 max-h-[200px] overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <p className="text-[11px] text-white/60 mb-1">{t.foundLinkedRecords}</p>

                            {foundPatients.map((p, idx) => (
                                <div
                                    key={idx}
                                    onClick={() => handleSelectPatient(p)}
                                    className="group relative flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/30 cursor-pointer transition-all duration-200"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={cn("h-8 w-8 rounded-full bg-gradient-to-r flex items-center justify-center text-white font-bold text-xs shadow-md", gradientAccent)}>
                                            {p.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-white">{p.name}</p>
                                            <p className="text-[10px] text-white/50">{p.gender} | {p.dob}</p>
                                        </div>
                                    </div>
                                    <ChevronRight className="h-4 w-4 text-white/20 group-hover:text-white/60 transition-colors" />
                                </div>
                            ))}

                            <div
                                onClick={() => handleSelectPatient(null)}
                                className="group relative flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-white/20 hover:bg-white/5 hover:border-white/40 cursor-pointer transition-all duration-200 mt-1"
                            >
                                <PlusCircle className="h-4 w-4 text-white/60 group-hover:text-white transition-colors" />
                                <span className="text-xs font-medium text-white/60 group-hover:text-white transition-colors">{t.addNewPatient}</span>
                            </div>
                        </div>
                    )}

                    {/* STAGE 3: NEW PATIENT FORM */}
                    {stage === 'profile_confirm' && (
                        <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300">


                            {/* Name Field & Mic */}
                            <div>
                                <Label className="text-[10px] text-white/60 ml-1 mb-1 block font-medium">{t.fullName}</Label>
                                <div className="flex gap-2">
                                    <div className="relative group flex-1">
                                        <User className={iconStyles} />
                                        <Input
                                            value={profileData.name}
                                            onChange={(e) => setProfileData(p => ({ ...p, name: e.target.value }))}
                                            placeholder={t.fullName}
                                            className={sleekInputStyles}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* DOB and Gender */}
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <Label className="text-[10px] text-white/60 ml-1 mb-1 block flex gap-1 items-center"><CalendarDays className="h-2.5 w-2.5" /> {t.dateOfBirth}</Label>
                                    <div className="flex gap-1">
                                        <select value={dVal} onChange={(e) => handleDatePartChange('day', e.target.value)} className={dateSelectStyles}><option value="">{t.day}</option>{days.map(d => <option key={d} value={d} className="text-gray-900">{d}</option>)}</select>
                                        <select value={mVal} onChange={(e) => handleDatePartChange('month', e.target.value)} className={dateSelectStyles}><option value="">{t.month}</option>{months.map(m => <option key={m.value} value={m.value} className="text-gray-900">{m.label}</option>)}</select>
                                        <select value={yVal} onChange={(e) => handleDatePartChange('year', e.target.value)} className={dateSelectStyles}><option value="">{t.year}</option>{years.map(y => <option key={y} value={y} className="text-gray-900">{y}</option>)}</select>
                                    </div>
                                </div>
                                <div>
                                    <Label className="text-[10px] text-white/60 ml-2 mb-1 block">{t.gender}</Label>
                                    <div className="relative group">
                                        <Users className={iconStyles} />
                                        <select value={profileData.gender} onChange={(e) => setProfileData(p => ({ ...p, gender: e.target.value }))} className={cn(sleekInputStyles, "pl-9 appearance-none")}>
                                            <option value="" className="text-gray-500">{t.selectGender}</option>
                                            <option value="Male" className="text-gray-900">{t.male}</option>
                                            <option value="Female" className="text-gray-900">{t.female}</option>
                                            <option value="Other" className="text-gray-900">{t.other}</option>
                                        </select>
                                        <ChevronRight className="absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 rotate-90 text-white/30 pointer-events-none" />
                                    </div>
                                </div>
                            </div>

                            {/* --- LOCATION BUTTON --- */}


                            {askAddress && (
                                <div className="w-full">
                                    <button
                                        type="button"
                                        onClick={() => setIsMapOpen(true)}
                                        className={cn(
                                            "w-full flex items-center justify-start gap-3 py-2 px-4 rounded-xl transition-all border shadow-sm relative overflow-hidden group",
                                            profileData.address
                                                ? `bg-gradient-to-r ${gradientAccent} text-white border-transparent`
                                                : "bg-white/5 border-white/10 hover:border-white/20 text-white/70 hover:text-white"
                                        )}
                                    >
                                        {/* Gradient Hover Effect */}
                                        {!profileData.address && (
                                            <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 bg-gradient-to-r ${gradientAccent} transition-opacity duration-300`} />
                                        )}

                                        {profileData.address ? (
                                            <>
                                                <div className="bg-white/20 p-1.5 rounded-full shrink-0">
                                                    <Check className="h-3.5 w-3.5" />
                                                </div>
                                                <div className="flex-1 min-w-0 text-left">
                                                    <span className="text-[10px] opacity-80 uppercase tracking-widest font-medium block">{t.locationSelected}</span>
                                                    <span className="text-xs truncate block">{profileData.address}</span>
                                                </div>
                                                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded whitespace-nowrap">{t.change}</span>
                                            </>
                                        ) : (
                                            <>
                                                <div className="bg-white/10 p-1.5 rounded-full shrink-0 group-hover:bg-white/20 transition-colors">
                                                    <MapPin className="h-3.5 w-3.5 group-hover:scale-110 transition-transform duration-300" />
                                                </div>
                                                <span className="text-xs font-medium relative z-10 flex-1 text-left">{t.captureAddress}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}


                            {/* Map Modal */}
                            <LocationPickerModal
                                isOpen={isMapOpen}
                                onClose={() => setIsMapOpen(false)}
                                gradient={gradientAccent}
                                onSelectLocation={(lat, lng, address) => {
                                    setProfileData(prev => ({ ...prev, latitude: lat, longitude: lng, address: address || '' }));
                                    setIsMapOpen(false);
                                }}
                            />

                            {profileData.address && (
                                <div className="mt-2 p-2 bg-white/5 rounded border border-white/10 animate-in fade-in slide-in-from-top-1">
                                    <p className="text-[10px] text-white/50 uppercase tracking-wider mb-0.5 font-semibold">{t.selectedAddress}</p>
                                    <p className="text-xs text-white/90 leading-relaxed">{profileData.address}</p>
                                </div>
                            )}

                            <div className="flex items-start space-x-2 px-1 mt-3">
                                <Checkbox id="consent" checked={profileData.consent} onCheckedChange={(c) => setProfileData(p => ({ ...p, consent: c === true }))} className={cn("border-white/30 h-3.5 w-3.5 data-[state=checked]:border-transparent text-white mt-0.5", `data-[state=checked]:bg-gradient-to-r ${gradientAccent}`)} />
                                <label htmlFor="consent" className="text-[10px] leading-tight text-white/70">
                                    {t.termsAgree} <a href={URLS.TERMS_AND_CONDITIONS} target="_blank" rel="noopener noreferrer" className="underline hover:text-white transition-colors">{t.termsLink}</a>.
                                </label>
                            </div>

                            {/* Centered Round Mic Button */}
                            <div className="flex justify-center mt-4 relative z-40 p-4">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        stopAudio();
                                        toggleRecording();
                                    }}
                                    style={{ width: '64px', height: '64px', minWidth: '64px', minHeight: '64px' }}
                                    className={cn(
                                        "shrink-0 p-0 z-40 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl active:scale-95 overflow-visible m-1",
                                        isRecording
                                            ? cn("text-white animate-pulse brightness-75 saturate-150 ring-4 ring-white/20", `bg-gradient-to-r ${gradientAccent || 'from-brand-start to-brand-end'}`)
                                            : cn("text-white", `bg-gradient-to-r ${gradientAccent || 'from-brand-start to-brand-end'}`)
                                    )}
                                    title={isRecording ? t.stopRecording : t.useVoice}
                                >
                                    <Mic className="h-6 w-6 shrink-0 text-white drop-shadow-md transform-gpu overflow-visible" />
                                </button>
                            </div>

                            {error && <p className="text-[10px] text-red-300 text-center">{error}</p>}

                            <Button onClick={handleStartSession} className={cn("h-8 flex-1 rounded-lg font-bold text-white text-xs shadow-lg mt-1", `bg-gradient-to-r ${gradientAccent} hover:brightness-110`)}>
                                <span className="flex items-center gap-2">{t.bookAppointment} <PlayCircle className="h-3.5 w-3.5" /></span>
                            </Button>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
}
