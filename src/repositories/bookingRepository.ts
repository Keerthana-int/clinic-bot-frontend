import { fetchFromApi } from '../infrastructure/api-client';
import { API_ENDPOINTS } from '../domain/constants';
import { BookingPayload, BookingResponse } from '../domain/types';
import logger from '../lib/logger';

export const bookAppointment = async (payload: BookingPayload): Promise<BookingResponse> => {
    logger.info("bookingRepository: bookAppointment called.", { doctor_id: payload.doctor_id, date: payload.selected_date, time: payload.selected_time });
    try {
        const response = await fetchFromApi(API_ENDPOINTS.BOOK_APPOINTMENT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        logger.info("bookingRepository: bookAppointment success.", { status_code: response.status_code });
        return response;
    } catch (error) {
        logger.error("bookingRepository: bookAppointment failed.", error);
        throw error;
    }
};
