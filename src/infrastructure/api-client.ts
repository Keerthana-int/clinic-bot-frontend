import { ENV } from '../domain/constants';

export const API_BASE_URL = ENV.API_URL;


export async function fetchFromApi(endpoint: string, options: RequestInit = {}, returnRaw: boolean = false) {
    const url = `${API_BASE_URL}${endpoint}`;
    const response = await fetch(url, options);
    if (!response.ok) {
        throw new Error(`API call failed: ${response.statusText}`);
    }
    if (returnRaw) return response;
    return response.json();
}
