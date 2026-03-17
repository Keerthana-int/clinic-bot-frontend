import logger from '../lib/logger';
import { fetchFromApi } from '../infrastructure/api-client';
import { API_ENDPOINTS } from '../domain/constants';

export const clinicRepository = {
    getClinicInfo: async () => {
        logger.debug("clinicRepository: getClinicInfo called.");
        try {
            const data = await fetchFromApi(API_ENDPOINTS.CLINIC_INFO);
            logger.debug("clinicRepository: getClinicInfo success.");
            return data;
        } catch (error) {
            logger.error("clinicRepository: getClinicInfo failed.", error);
            throw error;
        }
    }
};
