import { TokenUsage } from '../domain/types';
import { COST_CONFIG } from '../domain/constants';

// --- Cost Calculation ---
export const calculateTurnCost = (usage: TokenUsage | null): number => {
    if (!usage) return 0;
    const { USD_TO_INR_RATE, PRICES } = COST_CONFIG;
    const prices = {
        INPUT_TEXT: PRICES.INPUT_TEXT * USD_TO_INR_RATE,
        INPUT_AUDIO: PRICES.INPUT_AUDIO * USD_TO_INR_RATE,
        OUTPUT_TEXT: PRICES.OUTPUT_TEXT * USD_TO_INR_RATE,
        OUTPUT_AUDIO: PRICES.OUTPUT_AUDIO * USD_TO_INR_RATE,
    };
    let turnCost = 0;
    for (const detail of (usage.promptTokensDetails || [])) {
        const tokenCount = detail.tokenCount ?? 0;
        const modalityKey = `INPUT_${detail.modality.toUpperCase()}` as keyof typeof prices;
        if (prices[modalityKey]) turnCost += (tokenCount / 1_000_000) * prices[modalityKey];
    }
    for (const detail of (usage.responseTokensDetails || [])) {
        const tokenCount = detail.tokenCount ?? 0;
        const modalityKey = `OUTPUT_${detail.modality.toUpperCase()}` as keyof typeof prices;
        if (prices[modalityKey]) turnCost += (tokenCount / 1_000_000) * prices[modalityKey];
    }
    return turnCost;
};
