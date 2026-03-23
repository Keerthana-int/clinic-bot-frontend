import logger from "../lib/logger";

export const geolocationService = {
    getCurrentPosition: (): Promise<GeolocationPosition> => {
        logger.debug("GeolocationService: Requesting current position.");
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                const error = new Error("Geolocation not supported.");
                logger.error("GeolocationService: Geolocation not supported.", error);
                reject(error);
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    logger.info("GeolocationService: Position retrieved.", {
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    });
                    resolve(position);
                },
                (error) => {
                    logger.error("GeolocationService: Failed to retrieve position.", error);
                    reject(error);
                }
            );
        });
    }
};
