import { base64ToArray, arrayBufferToBase64 } from './audioService';
import logger from "../lib/logger";

export class ChatService {
    private socket: WebSocket | null = null;
    private offlineQueue: any[] = [];
    private isFlushing = false;

    connect(url: string, onOpen: () => void, onMessage: (event: MessageEvent) => void, onClose: (event: CloseEvent) => void, onError: (event: Event) => void) {
        if (this.socket) {
            logger.info("ChatService: Closing existing socket before new connection.");
            this.socket.close();
        }
        logger.info(`ChatService: Connecting to ${url}`);
        this.socket = new WebSocket(url);

        this.socket.onopen = () => {
            logger.info("ChatService: WebSocket connected.");
            onOpen();
            this.flushQueue(); // Auto-flush on connect
        };

        this.socket.onmessage = (event) => {
            const dataPreview = typeof event.data === 'string'
                ? (event.data.length > 100 ? event.data.substring(0, 100) + '...' : event.data)
                : `Binary data (${event.data.size || event.data.byteLength || '?'} bytes)`;
            logger.debug(`ChatService: Message received: ${dataPreview}`);
            onMessage(event);
        };

        this.socket.onclose = (event) => {
            logger.warn(`ChatService: WebSocket closed. Code: ${event.code}, Reason: ${event.reason}`);
            onClose(event);
        };

        this.socket.onerror = (event) => {
            logger.error("ChatService: WebSocket error", event);
            onError(event);
        };
    }

    private sentMessageIds = new Set<string>();

    sendMessage(message: object) {
        const msgId = (message as any).id;
        if (msgId) {
            if (this.sentMessageIds.has(msgId)) {
                logger.warn(`ChatService: [DEDUP] Duplicate message ID detected: ${msgId}. Dropping.`);
                return true;
            }
            logger.info(`ChatService: [DEDUP] New message ID processed: ${msgId}`);
            this.sentMessageIds.add(msgId);
            // Cleanup ID after 10 seconds to save memory
            setTimeout(() => this.sentMessageIds.delete(msgId), 10000);
        }

        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            try {
                // logger.debug(`ChatService: Direct Send`, message);
                this.socket.send(JSON.stringify(message));
                return true;
            } catch (err) {
                logger.error("ChatService: Error sending message, queuing instead.", err);
                this.offlineQueue.push(message);
                return true;
            }
        }

        // Offline or Connecting -> Queue it
        logger.warn(`ChatService: Socket not OPEN (${this.socket?.readyState}). Queuing message. Queue Size: ${this.offlineQueue.length + 1}`);
        this.offlineQueue.push(message);
        return true;
    }

    private optimizeQueue() {
        if (this.offlineQueue.length < 2) return;

        logger.info("ChatService: Optimizing offline queue...");
        const optimizedQueue: any[] = [];
        let audioAccumulator: Uint8Array[] = [];
        let accumulatedTurnComplete = false;
        let lastAudioId = "";

        const flushAccumulator = () => {
            if (audioAccumulator.length > 0) {
                // Merge buffers
                const totalLength = audioAccumulator.reduce((sum, buf) => sum + buf.length, 0);
                const mergedBuffer = new Uint8Array(totalLength);
                let offset = 0;
                for (const buf of audioAccumulator) {
                    mergedBuffer.set(buf, offset);
                    offset += buf.length;
                }

                // Create new message
                const newId = `audio-batch-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                logger.info(`ChatService: Batched ${audioAccumulator.length} audio chunks into ${totalLength} bytes. New ID: ${newId}`);

                const newMessage = {
                    id: newId,
                    mime_type: "audio/pcm",
                    data: arrayBufferToBase64(mergedBuffer.buffer),
                    turn_complete: accumulatedTurnComplete
                };

                optimizedQueue.push(newMessage);

                // Reset
                audioAccumulator = [];
                accumulatedTurnComplete = false;
            }
        };

        for (const msg of this.offlineQueue) {
            if (msg.mime_type === "audio/pcm" && msg.data) {
                try {
                    const buffer = new Uint8Array(base64ToArray(msg.data));
                    audioAccumulator.push(buffer);
                    if (msg.turn_complete) accumulatedTurnComplete = true;
                    lastAudioId = msg.id;
                } catch (e) {
                    logger.error("ChatService: Failed to decode audio chunk during optimization", e);
                    flushAccumulator(); // Flush what we have valid
                    optimizedQueue.push(msg); // Push invalid one as-is
                }
            } else {
                // Non-audio message -> Flush accumulator first
                flushAccumulator();
                optimizedQueue.push(msg);
            }
        }

        // Flush remaining
        flushAccumulator();

        if (optimizedQueue.length < this.offlineQueue.length) {
            logger.info(`ChatService: Queue optimization reduced size from ${this.offlineQueue.length} to ${optimizedQueue.length}`);
            this.offlineQueue = optimizedQueue;
        }
    }

    async flushQueue() {
        if (this.isFlushing) return;

        // Check if queue has items
        if (this.offlineQueue.length === 0) return;

        this.isFlushing = true;

        // OPTIMIZE: Batch audio chunks
        this.optimizeQueue();

        logger.info(`ChatService: Flushing ${this.offlineQueue.length} offline messages.`);

        while (this.offlineQueue.length > 0) {
            // Check socket state inside the loop
            if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
                logger.warn("ChatService: Socket closed during flush. Stopping.");
                break;
            }

            const msg = this.offlineQueue[0]; // Peek
            try {
                this.socket.send(JSON.stringify(msg));
                // Remove from queue ONLY after 'send' succeeds (no throw)
                this.offlineQueue.shift();

                await new Promise(r => setTimeout(r, 50)); // Rate limit
            } catch (e) {
                logger.error("ChatService: Flush error", e);
                // If send failed, do we remove or keep? 
                // If it's a socket error, we likely hit 'break' next iteration or in this catch.
                // For safety, if send throws, we might want to break and retry later?
                // Or if it's a data error, discard?
                // Standard socket send error implies connection issue.
                // Let's break to preserve order and retry on next connect.
                logger.warn("ChatService: Stopping flush due to error.");
                break;
            }
        }

        this.isFlushing = false;
        logger.info("ChatService: Flush complete/stopped.");
    }

    clearQueue() {
        if (this.offlineQueue.length > 0) {
            logger.info("ChatService: Clearing offline queue.");
            this.offlineQueue = [];
        }
    }

    close() {
        if (this.socket) {
            logger.info("ChatService: Manually closing socket.");
            this.socket.close();
            this.socket = null;
        } else {
            logger.debug("ChatService: close called but no socket exists.");
        }
    }

    get readyState() {
        return this.socket?.readyState;
    }
}

export const chatService = new ChatService();
