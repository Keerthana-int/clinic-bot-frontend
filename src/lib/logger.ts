
type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
};

// Default to 'info' if not set, or 'debug' in development if preferred.
// Checks NEXT_PUBLIC_LOG_LEVEL first.
const CURRENT_LOG_LEVEL: LogLevel = (process.env.NEXT_PUBLIC_LOG_LEVEL as LogLevel) || 'info';

let sessionId: string | null = null;

const getTimestamp = () => new Date().toISOString();

const formatMessage = (level: LogLevel, message: string, data?: any) => {
    const timestamp = getTimestamp();
    const sessionTag = sessionId ? ` [Session: ${sessionId}]` : '';
    const dataString = data ? `\nData: ${JSON.stringify(data, null, 2)}` : '';
    return `[${timestamp}]${sessionTag} [${level.toUpperCase()}] ${message}${dataString}`;
};

const shouldLog = (level: LogLevel): boolean => {
    return LOG_LEVELS[level] >= LOG_LEVELS[CURRENT_LOG_LEVEL];
};

const logger = {
    setSessionId: (id: string | null) => {
        sessionId = id;
    },

    debug: (message: string, data?: any) => {
        if (shouldLog('debug')) {
            console.debug(formatMessage('debug', message, data));
        }
    },
    info: (message: string, data?: any) => {
        if (shouldLog('info')) {
            console.info(formatMessage('info', message, data));
        }
    },
    warn: (message: string, data?: any) => {
        if (shouldLog('warn')) {
            console.warn(formatMessage('warn', message, data));
        }
    },
    error: (message: string, error?: any) => {
        if (shouldLog('error')) {
            console.error(formatMessage('error', message, error));
        }
    },
};

export default logger;
