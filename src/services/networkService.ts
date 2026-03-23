import logger from "../lib/logger";
import { URLS } from "../domain/constants";


export const networkService = {
    checkConnectivity: async (): Promise<{ success: boolean; reason: string }> => {
        logger.debug("NetworkService: Checking connectivity.");
        if (!navigator.onLine) {
            logger.warn("NetworkService: navigator.onLine is false.");
            return { success: false, reason: 'offline' };
        }
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        try {
            await fetch(URLS.GENERATE_204 + Date.now(), { method: 'GET', cache: 'no-store', signal: controller.signal, mode: 'no-cors' });
            clearTimeout(timeoutId);
            logger.info("NetworkService: Connectivity check passed (online).");
            return { success: true, reason: 'online' };
        } catch (error) {
            clearTimeout(timeoutId);
            if (error instanceof Error && error.name === 'AbortError') {
                logger.warn("NetworkService: Connectivity check timed out.");
                return { success: false, reason: 'timeout' };
            }
            logger.warn("NetworkService: Connectivity check failed (offline).", error);
            return { success: false, reason: 'offline' };
        }
    }
};
