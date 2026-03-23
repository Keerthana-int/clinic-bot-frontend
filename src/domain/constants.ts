import { PT_Sans, Source_Code_Pro } from 'next/font/google';

export const gradientColorClasses = [
    "from-brand-start to-brand-end",
    "from-brand-start to-brand-end",
    "from-brand-start to-brand-end",
    "from-brand-start to-brand-end",
    "from-brand-start to-brand-end",
];

export const COLOR_THEMES: Record<string, string> = {
    "Default": "from-brand-start to-brand-end",
    "Blue": "from-blue-500 to-cyan-500",
    "Green": "from-green-500 to-emerald-500",
    "Red": "from-red-500 to-orange-500",
    "Purple": "from-purple-500 to-indigo-500",
    "Pink": "from-pink-500 to-rose-500",
    "Teal": "from-teal-400 to-blue-500",
    "Orange": "from-orange-400 to-red-500",
    "Indigo": "from-indigo-500 to-purple-600",
    "Cyan": "from-cyan-400 to-blue-500",
};

export const DOCTOR_CARD_GRADIENT = "from-brand-start to-brand-end";

export const getRandomColor = () =>
    gradientColorClasses[
    Math.floor(Math.random() * gradientColorClasses.length)
    ];

export const languageData = [
    { name: 'English', native: 'English', bgColor: "bg-language-blue" },
    { name: 'हिन्दी', native: 'Hindi', bgColor: "bg-language-orange" },
    { name: 'ಕನ್ನಡ', native: 'Kannada', bgColor: "bg-language-red" },
    { name: 'தமிழ்', native: 'Tamil', bgColor: "bg-language-indigo" },
    { name: 'తెలుగు', native: 'Telugu', bgColor: "bg-language-purple" },
    { name: 'മലയാളം', native: 'Malayalam', bgColor: "bg-language-pink" },
    { name: 'ଓଡିଆ', native: 'Odia', bgColor: "bg-language-green" },
    { name: 'মराठी', native: 'Marathi', bgColor: "bg-language-teal" },
    { name: 'বাংলা', native: 'Bengali', bgColor: "bg-language-blue" },
    { name: 'অসমীয়া', native: 'Assamese', bgColor: "bg-language-orange" },
    { name: 'ગુજરાતી', native: 'Gujarati', bgColor: "bg-language-red" },
    { name: 'નેपाली', native: 'Nepali', bgColor: "bg-language-indigo" },
    { name: 'සිංහල', native: 'Sinhala', bgColor: "bg-language-pink" },
    { name: 'Kiswahili', native: 'Swahili', bgColor: "bg-language-teal" },
    { name: 'ﺎﻠﻋﺮﺒﻳﺓ', native: 'Arabic', bgColor: "bg-language-purple" },
    { name: 'Français', native: 'French', bgColor: "bg-language-blue" },
    { name: 'Español', native: 'Spanish', bgColor: "bg-language-orange" },
    { name: 'አማርኛ', native: 'Amharic', bgColor: "bg-language-red" },
    { name: 'कोंकणी', native: 'Konkani', bgColor: "bg-language-indigo" },
    { name: 'اردو', native: 'Urdu', bgColor: "bg-language-purple" },
    { name: 'ދިވެހި', native: 'Dhivehi', bgColor: "bg-language-pink" },
    { name: 'Pidgin', native: 'Nigerian Pidgin', bgColor: "bg-language-teal" },
];

// --- Environment & Config ---
export const ENV = {
    API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/clinic-bot',
    WEBSOCKET_URL: process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'ws://localhost:8000/clinic-bot/api/ws/',
    CLINIC_DETAILS_URL: process.env.NEXT_PUBLIC_CLINIC_DETAILS_URL,
    OTP_TEST_MODE: process.env.NEXT_PUBLIC_OTP_TEST_MODE === 'true',
    BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '/clinic-bot/portal', // Fallback to match next.config.ts
    APP_URL: process.env.NEXT_PUBLIC_APP_URL || '',
    FORM_ASSISTANT_WS_URL: process.env.NEXT_PUBLIC_FORM_ASSISTANT_WS_URL,
    SYMPTOM_COLLECTOR_PATH: process.env.NEXT_PUBLIC_SYMPTOM_COLLECTOR_PATH || '/symptom-collector-bot/portal',
};

// --- URLs ---
export const URLS = {
    TERMS_AND_CONDITIONS: 'https://home.linqmd.com/legal/terms-conditions',
    GENERATE_204: 'https://clients3.google.com/generate_204?_t=',
};

export const LEAFLET_CONFIG = {
    ICON_URL: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    SHADOW_URL: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    TILE_LAYER_URL: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};

export const NOMINATIM_CONFIG = {
    SEARCH_URL: 'https://nominatim.openstreetmap.org/search',
    REVERSE_URL: 'https://nominatim.openstreetmap.org/reverse',
};

// --- API Endpoints ---
export const API_ROUTE_PREFIX = '/api';

export const API_ENDPOINTS = {
    BOOK_APPOINTMENT: `${API_ROUTE_PREFIX}/book-appointment`,
    CLINIC_INFO: `${API_ROUTE_PREFIX}/clinic-info`,
    CLINIC_DETAILS: `${API_ROUTE_PREFIX}/clinic/details`,
    GENERATE_OTP: `${API_ROUTE_PREFIX}/generate-otp`,
    OTP_VERIFY_BOOKING: `${API_ROUTE_PREFIX}/otp-verify-booking-appointment`,
    VERIFY_PATIENT: `${API_ROUTE_PREFIX}/verify-patient`,
    GET_AUDIO_PROMPT: `${API_ROUTE_PREFIX}/get-audio-prompt`,
    CLEANUP_SESSIONS: `${API_ROUTE_PREFIX}/cleanup-sessions`,
};

// --- WebSocket Config ---
export const WS_CONFIG = {
    FORM_ASSISTANT_PATH: '/ws-form-assistant/',
};

// --- Timeouts & Thresholds ---
export const TIMEOUTS = {
    RESPONSE_MS: 3000,
    SESSION_MS: 60000,
};

// --- Audio Configuration ---
export const AUDIO_CONFIG = {
    SILENCE_THRESHOLD_MS: 3600000, // Disabled
    SILENCE_AMPLITUDE_THRESHOLD: 0.01,
    MIC_AUTO_OFF_MS: 3600000, // Disabled
    MIN_SPEECH_DURATION_MS: 500,
};

// --- Cost Configuration ---
export const COST_CONFIG = {
    USD_TO_INR_RATE: 88,
    PRICES: {
        INPUT_TEXT: 0.35,
        INPUT_AUDIO: 2.10,
        OUTPUT_TEXT: 1.50,
        OUTPUT_AUDIO: 8.50,
    },
};

// --- Form & UI Configuration ---
export const FORM_CONFIG = {
    OTP_LENGTH: 4,
    PHONE_REGEX: /^\d{10}$/,
    RESEND_TIMER_SEC: 30,
    MAX_BOOKING_RETRIES: 3,
};

export const INTENT_MAPPING: Record<string, string> = {
    'contact': 'identity_intro',
    'otp': 'identity_otp',
    'patient_selection': 'identity_select',
    'profile_confirm': 'identity_new'
};

export const LANGUAGE_ISO_MAP: Record<string, string> = {
    "english": "en", "hindi": "hi", "kannada": "kn", "tamil": "ta", "telugu": "te",
    "malayalam": "ml", "marathi": "mr", "bengali": "bn", "gujarati": "gu",
    "nepali": "ne", "sinhala": "si", "arabic": "ar", "swahili": "sw", "odia": "or", "assamese": "as", "french": "fr", "spanish": "sp",
    "amharic": "am", "konkani": "kok", "urdu": "ur", "dhivehi": "dv", "nigerian pidgin": "pcm"
};

export const LARGE_FONT_LANGUAGES = [
    "hi", "kn", "ta", "te", "ml", "mr", "bn", "gu",
    "ne", "si", "ar", "or", "as", "am", "kok", "ur", "dv"
];

export const UI_CONFIG = {
    TOAST_LIMIT: 1,
    TOAST_REMOVE_DELAY: 1000000,
    MOBILE_BREAKPOINT: 768,
};

export const COUNTRY_CODES = [
    { code: '+91', country: 'IN', label: '🇮🇳 +91' },
    { code: '+1', country: 'US', label: '🇺🇸 +1' },
    { code: '+1', country: 'CA', label: '🇨🇦 +1' },
    { code: '+44', country: 'UK', label: '🇬🇧 +44' },
    { code: '+971', country: 'UAE', label: '🇦🇪 +971' },
    { code: '+61', country: 'AU', label: '🇦🇺 +61' },
    { code: '+65', country: 'SG', label: '🇸🇬 +65' },
    { code: '+93', country: 'AF', label: '🇦🇫 +93' },
    { code: '+355', country: 'AL', label: '🇦🇱 +355' },
    { code: '+213', country: 'DZ', label: '🇩🇿 +213' },
    { code: '+376', country: 'AD', label: '🇦🇩 +376' },
    { code: '+244', country: 'AO', label: '🇦🇴 +244' },
    { code: '+54', country: 'AR', label: '🇦🇷 +54' },
    { code: '+374', country: 'AM', label: '🇦🇲 +374' },
    { code: '+297', country: 'AW', label: '🇦🇼 +297' },
    { code: '+43', country: 'AT', label: '🇦🇹 +43' },
    { code: '+994', country: 'AZ', label: '🇦🇿 +994' },
    { code: '+973', country: 'BH', label: '🇧🇭 +973' },
    { code: '+880', country: 'BD', label: '🇧🇩 +880' },
    { code: '+375', country: 'BY', label: '🇧🇾 +375' },
    { code: '+32', country: 'BE', label: '🇧🇪 +32' },
    { code: '+501', country: 'BZ', label: '🇧🇿 +501' },
    { code: '+229', country: 'BJ', label: '🇧🇯 +229' },
    { code: '+975', country: 'BT', label: '🇧🇹 +975' },
    { code: '+591', country: 'BO', label: '🇧🇴 +591' },
    { code: '+387', country: 'BA', label: '🇧🇦 +387' },
    { code: '+267', country: 'BW', label: '🇧🇼 +267' },
    { code: '+55', country: 'BR', label: '🇧🇷 +55' },
    { code: '+673', country: 'BN', label: '🇧🇳 +673' },
    { code: '+359', country: 'BG', label: '🇧🇬 +359' },
    { code: '+226', country: 'BF', label: '🇧🇫 +226' },
    { code: '+257', country: 'BI', label: '🇧🇮 +257' },
    { code: '+855', country: 'KH', label: '🇰🇭 +855' },
    { code: '+237', country: 'CM', label: '🇨🇲 +237' },
    { code: '+238', country: 'CV', label: '🇨🇻 +238' },
    { code: '+236', country: 'CF', label: '🇨🇫 +236' },
    { code: '+235', country: 'TD', label: '🇹🇩 +235' },
    { code: '+56', country: 'CL', label: '🇨🇱 +56' },
    { code: '+86', country: 'CN', label: '🇨🇳 +86' },
    { code: '+57', country: 'CO', label: '🇨🇴 +57' },
    { code: '+269', country: 'KM', label: '🇰🇲 +269' },
    { code: '+242', country: 'CG', label: '🇨🇬 +242' },
    { code: '+243', country: 'CD', label: '🇨🇩 +243' },
    { code: '+506', country: 'CR', label: '🇨🇷 +506' },
    { code: '+385', country: 'HR', label: '🇭🇷 +385' },
    { code: '+53', country: 'CU', label: '🇨🇺 +53' },
    { code: '+357', country: 'CY', label: '🇨🇾 +357' },
    { code: '+420', country: 'CZ', label: '🇨🇿 +420' },
    { code: '+45', country: 'DK', label: '🇩🇰 +45' },
    { code: '+253', country: 'DJ', label: '🇩🇯 +253' },
    { code: '+593', country: 'EC', label: '🇪🇨 +593' },
    { code: '+20', country: 'EG', label: '🇪🇬 +20' },
    { code: '+503', country: 'SV', label: '🇸🇻 +503' },
    { code: '+240', country: 'GQ', label: '🇬🇶 +240' },
    { code: '+291', country: 'ER', label: '🇪🇷 +291' },
    { code: '+372', country: 'EE', label: '🇪🇪 +372' },
    { code: '+251', country: 'ET', label: '🇪🇹 +251' },
    { code: '+679', country: 'FJ', label: '🇫🇯 +679' },
    { code: '+358', country: 'FI', label: '🇫🇮 +358' },
    { code: '+33', country: 'FR', label: '🇫🇷 +33' },
    { code: '+241', country: 'GA', label: '🇬🇦 +241' },
    { code: '+220', country: 'GM', label: '🇬🇲 +220' },
    { code: '+995', country: 'GE', label: '🇬🇪 +995' },
    { code: '+49', country: 'DE', label: '🇩🇪 +49' },
    { code: '+233', country: 'GH', label: '🇬🇭 +233' },
    { code: '+30', country: 'GR', label: '🇬🇷 +30' },
    { code: '+299', country: 'GL', label: '🇬🇱 +299' },
    { code: '+502', country: 'GT', label: '🇬🇹 +502' },
    { code: '+224', country: 'GN', label: '🇬🇳 +224' },
    { code: '+245', country: 'GW', label: '🇬🇼 +245' },
    { code: '+509', country: 'HT', label: '🇭🇹 +509' },
    { code: '+504', country: 'HN', label: '🇭🇳 +504' },
    { code: '+852', country: 'HK', label: '🇭🇰 +852' },
    { code: '+36', country: 'HU', label: '🇭🇺 +36' },
    { code: '+354', country: 'IS', label: '🇮🇸 +354' },
    { code: '+62', country: 'ID', label: '🇮🇩 +62' },
    { code: '+98', country: 'IR', label: '🇮🇷 +98' },
    { code: '+964', country: 'IQ', label: '🇮🇶 +964' },
    { code: '+353', country: 'IE', label: '🇮🇪 +353' },
    { code: '+972', country: 'IL', label: '🇮🇱 +972' },
    { code: '+39', country: 'IT', label: '🇮🇹 +39' },
    { code: '+81', country: 'JP', label: '🇯🇵 +81' },
    { code: '+962', country: 'JO', label: '🇯🇴 +962' },
    { code: '+7', country: 'KZ', label: '🇰🇿 +7' },
    { code: '+254', country: 'KE', label: '🇰🇪 +254' },
    { code: '+965', country: 'KW', label: '🇰🇼 +965' },
    { code: '+996', country: 'KG', label: '🇰🇬 +996' },
    { code: '+856', country: 'LA', label: '🇱🇦 +856' },
    { code: '+371', country: 'LV', label: '🇱🇻 +371' },
    { code: '+961', country: 'LB', label: '🇱🇧 +961' },
    { code: '+266', country: 'LS', label: '🇱🇸 +266' },
    { code: '+231', country: 'LR', label: '🇱🇷 +231' },
    { code: '+218', country: 'LY', label: '🇱🇾 +218' },
    { code: '+423', country: 'LI', label: '🇱🇮 +423' },
    { code: '+370', country: 'LT', label: '🇱🇹 +370' },
    { code: '+352', country: 'LU', label: '🇱🇺 +352' },
    { code: '+853', country: 'MO', label: '🇲🇴 +853' },
    { code: '+389', country: 'MK', label: '🇲🇰 +389' },
    { code: '+261', country: 'MG', label: '🇲🇬 +261' },
    { code: '+265', country: 'MW', label: '🇲🇼 +265' },
    { code: '+60', country: 'MY', label: '🇲🇾 +60' },
    { code: '+960', country: 'MV', label: '🇲🇻 +960' },
    { code: '+223', country: 'ML', label: '🇲🇱 +223' },
    { code: '+356', country: 'MT', label: '🇲🇹 +356' },
    { code: '+222', country: 'MR', label: '🇲🇷 +222' },
    { code: '+230', country: 'MU', label: '🇲🇺 +230' },
    { code: '+52', country: 'MX', label: '🇲🇽 +52' },
    { code: '+373', country: 'MD', label: '🇲🇩 +373' },
    { code: '+377', country: 'MC', label: '🇲🇨 +377' },
    { code: '+976', country: 'MN', label: '🇲🇳 +976' },
    { code: '+382', country: 'ME', label: '🇲🇪 +382' },
    { code: '+212', country: 'MA', label: '🇲🇦 +212' },
    { code: '+258', country: 'MZ', label: '🇲🇿 +258' },
    { code: '+95', country: 'MM', label: '🇲🇲 +95' },
    { code: '+264', country: 'NA', label: '🇳🇦 +264' },
    { code: '+977', country: 'NP', label: '🇳🇵 +977' },
    { code: '+31', country: 'NL', label: '🇳🇱 +31' },
    { code: '+64', country: 'NZ', label: '🇳🇿 +64' },
    { code: '+505', country: 'NI', label: '🇳🇮 +505' },
    { code: '+227', country: 'NE', label: '🇳🇪 +227' },
    { code: '+234', country: 'NG', label: '🇳🇬 +234' },
    { code: '+47', country: 'NO', label: '🇳🇴 +47' },
    { code: '+968', country: 'OM', label: '🇴🇲 +968' },
    { code: '+92', country: 'PK', label: '🇵🇰 +92' },
    { code: '+970', country: 'PS', label: '🇵🇸 +970' },
    { code: '+507', country: 'PA', label: '🇵🇦 +507' },
    { code: '+595', country: 'PY', label: '🇵🇾 +595' },
    { code: '+51', country: 'PE', label: '🇵🇪 +51' },
    { code: '+63', country: 'PH', label: '🇵🇭 +63' },
    { code: '+48', country: 'PL', label: '🇵🇱 +48' },
    { code: '+351', country: 'PT', label: '🇵🇹 +351' },
    { code: '+974', country: 'QA', label: '🇶🇦 +974' },
    { code: '+40', country: 'RO', label: '🇷🇴 +40' },
    { code: '+7', country: 'RU', label: '🇷🇺 +7' },
    { code: '+250', country: 'RW', label: '🇷🇼 +250' },
    { code: '+966', country: 'SA', label: '🇸🇦 +966' },
    { code: '+221', country: 'SN', label: '🇸🇳 +221' },
    { code: '+381', country: 'RS', label: '🇷🇸 +381' },
    { code: '+248', country: 'SC', label: '🇸🇨 +248' },
    { code: '+232', country: 'SL', label: '🇸🇱 +232' },
    { code: '+421', country: 'SK', label: '🇸🇰 +421' },
    { code: '+386', country: 'SI', label: '🇸🇮 +386' },
    { code: '+252', country: 'SO', label: '🇸🇴 +252' },
    { code: '+27', country: 'ZA', label: '🇿🇦 +27' },
    { code: '+82', country: 'KR', label: '🇰🇷 +82' },
    { code: '+34', country: 'ES', label: '🇪🇸 +34' },
    { code: '+94', country: 'LK', label: '🇱🇰 +94' },
    { code: '+249', country: 'SD', label: '🇸🇩 +249' },
    { code: '+46', country: 'SE', label: '🇸🇪 +46' },
    { code: '+41', country: 'CH', label: '🇨🇭 +41' },
    { code: '+963', country: 'SY', label: '🇸🇾 +963' },
    { code: '+886', country: 'TW', label: '🇹🇼 +886' },
    { code: '+992', country: 'TJ', label: '🇹🇯 +992' },
    { code: '+255', country: 'TZ', label: '🇹🇿 +255' },
    { code: '+66', country: 'TH', label: '🇹🇭 +66' },
    { code: '+216', country: 'TN', label: '🇹🇳 +216' },
    { code: '+90', country: 'TR', label: '🇹🇷 +90' },
    { code: '+993', country: 'TM', label: '🇹🇲 +993' },
    { code: '+256', country: 'UG', label: '🇺🇬 +256' },
    { code: '+380', country: 'UA', label: '🇺🇦 +380' },
    { code: '+598', country: 'UY', label: '🇺🇾 +598' },
    { code: '+998', country: 'UZ', label: '🇺🇿 +998' },
    { code: '+58', country: 'VE', label: '🇻🇪 +58' },
    { code: '+84', country: 'VN', label: '🇻🇳 +84' },
    { code: '+967', country: 'YE', label: '🇾🇪 +967' },
    { code: '+260', country: 'ZM', label: '🇿🇲 +260' },
    { code: '+263', country: 'ZW', label: '🇿🇼 +263' }
];

export const APP_METADATA = {
    title: "LinQMD Appointment Scheduler",
    description: "An AI-powered assistant to help you book appointments.",
};

export const APP_VIEWPORT = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
};

// 1. Setup fonts using next/font
export const FONT_PT_SANS = PT_Sans({
    subsets: ['latin'],
    weight: ['400', '700'],
    style: ['normal', 'italic'],
    variable: '--font-pt-sans',
});

export const FONT_SOURCE_CODE_PRO = Source_Code_Pro({
    subsets: ['latin'],
    weight: ['400', '700'],
    variable: '--font-source-code-pro',
});


export const DEFAULT_MAP_CENTER = { lat: 20.5937, lng: 78.9629 };

export const OPTION_COLORS = [
    { bg: 'bg-gradient-to-r from-brand-start to-brand-end', text: 'text-white', hover: 'hover:bg-gradient-to-r from-brand-start to-brand-end' },
    { bg: 'bg-gradient-to-r from-brand-start to-brand-end', text: 'text-white', hover: 'hover:bg-gradient-to-r from-brand-start to-brand-end' }
];

export const OPTION_ICONS = { 'In-Person': `${ENV.BASE_PATH}/image/in-person.png`, 'Tele-Consultation': `${ENV.BASE_PATH}/image/tele.png` };

