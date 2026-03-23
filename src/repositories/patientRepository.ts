import logger from '../lib/logger';
import { fetchFromApi } from '../infrastructure/api-client';
import { API_ENDPOINTS } from '../domain/constants';

export const patientRepository = {
    generateOtp: async (phoneNumber: string, type: number, doctorName: string) => {
        logger.info("patientRepository: generateOtp called.", { type, doctorName });
        try {
            const response = await fetchFromApi(`${API_ENDPOINTS.GENERATE_OTP}?phonenumber=${phoneNumber}&type=${type}&doc_name=${encodeURIComponent(doctorName)}`);
            logger.info("patientRepository: generateOtp success.");
            return response;
        } catch (error) {
            logger.error("patientRepository: generateOtp failed.", error);
            throw error;
        }
    },

    verifyOtp: async (otp: string, phoneNumber: string) => {
        logger.info("patientRepository: verifyOtp called.");
        try {
            const response = await fetchFromApi(`${API_ENDPOINTS.OTP_VERIFY_BOOKING}?otp=${otp}&phonenumber=${phoneNumber}`);
            logger.info("patientRepository: verifyOtp success.");
            return response;
        } catch (error) {
            logger.error("patientRepository: verifyOtp failed.", error);
            throw error;
        }
    },

    verifyPatient: async (phoneNumber: string) => {
        logger.info("patientRepository: verifyPatient called.");
        try {
            const response = await fetchFromApi(API_ENDPOINTS.VERIFY_PATIENT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone_number: phoneNumber })
            });
            logger.info("patientRepository: verifyPatient success.");
            return response;
        } catch (error) {
            logger.error("patientRepository: verifyPatient failed.", error);
            throw error;
        }
    },

    getAudioPrompt: async (text: string, language: string, isIntent: boolean) => {
        logger.debug("patientRepository: getAudioPrompt called.", { language, isIntent, textLength: text.length });
        try {
            const response = await fetchFromApi(API_ENDPOINTS.GET_AUDIO_PROMPT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text,
                    language,
                    is_intent: isIntent
                })
            }, true);

            if (!response.ok) {
                const errorText = await response.text();
                logger.error(`patientRepository: getAudioPrompt failed. Status: ${response.status} ${response.statusText}. Response: ${errorText}`);
                throw new Error(`Failed to get audio prompt: ${response.status}`);
            }

            const contentType = response.headers.get("content-type");
            if (contentType && contentType.includes("application/json")) {
                const data = await response.json();
                logger.debug("patientRepository: getAudioPrompt returned URL.");
                return data; // Returns { url: "..." }
            }

            // REMOVED: Static/Blob fallback. We now require S3 URLs.
            logger.error("patientRepository: getAudioPrompt received non-JSON response (likely static file).");
            throw new Error("Audio must be an S3 URL. Static file fallback is removed.");
        } catch (error) {
            logger.error("patientRepository: getAudioPrompt failed.", error);
            throw error;
        }
    }
};
