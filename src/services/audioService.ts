import logger from "../lib/logger";

/**
 * Singleton to manage a single AudioContext across the entire application.
 * This prevents volume ducking and inconsistencies on mobile devices.
 */
class GlobalAudio {
    private static instance: GlobalAudio;
    private _context: AudioContext | null = null;
    private _masterGainNode: GainNode | null = null;
    private _urlGainNode: GainNode | null = null;
    private _streamGainNode: GainNode | null = null;
    private _modulesReady: Promise<void> | null = null;
    private _inputWorkletUrl: string | null = null;
    private _outputWorkletUrl: string | null = null;

    private constructor() { }

    public static getInstance(): GlobalAudio {
        if (!GlobalAudio.instance) {
            GlobalAudio.instance = new GlobalAudio();
        }
        return GlobalAudio.instance;
    }

    public get context(): AudioContext {
        if (!this._context) {
            const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
            this._context = new AudioContextClass();
        }
        return this._context as AudioContext;
    }

    public get masterGainNode(): GainNode {
        if (!this._masterGainNode) {
            this._masterGainNode = this.context.createGain();
            this._masterGainNode.gain.value = 1.0;
            this._masterGainNode.connect(this.context.destination);
        }
        return this._masterGainNode;
    }

    public get urlGainNode(): GainNode {
        if (!this._urlGainNode) {
            this._urlGainNode = this.context.createGain();
            // 1.0 prevents the clipping/distortion on Samsung for pre-recorded files
            this._urlGainNode.gain.value = 1.0;
            this._urlGainNode.connect(this.masterGainNode);
        }
        return this._urlGainNode;
    }

    public get streamGainNode(): GainNode {
        if (!this._streamGainNode) {
            this._streamGainNode = this.context.createGain();
            // 1.5x boost for streamed chunks (Gemini TTS is often quieter)
            this._streamGainNode.gain.value = 1.5;
            this._streamGainNode.connect(this.masterGainNode);
        }
        return this._streamGainNode;
    }

    public async resume() {
        if (this._context && this._context.state === 'suspended') {
            await this._context.resume();
        }
    }

    public async ensureModulesReady(): Promise<void> {
        if (this._modulesReady) return this._modulesReady;

        this._modulesReady = (async () => {
            const context = this.context;

            const pcmRecorderProcessor = `class PCMProcessor extends AudioWorkletProcessor { constructor() { super(); } process(inputs, outputs, parameters) { if (inputs.length > 0 && inputs[0].length > 0) { const inputChannel = inputs[0][0]; const inputCopy = new Float32Array(inputChannel); this.port.postMessage(inputCopy); } return true; } } registerProcessor("pcm-recorder-processor", PCMProcessor);`;

            const pcmPlayerProcessor = `
                class PCMPlayerProcessor extends AudioWorkletProcessor {
                    constructor() {
                        super();
                        this.bufferSize = 24000 * 60; // 1 minute buffer at 24k
                        this.buffer = new Float32Array(this.bufferSize);
                        this.writeIndex = 0;
                        this.readIndex = 0;
                        this.isPlaying = false;
                        this.TARGET_SAMPLE_RATE = 24000;
                    
                        this.port.onmessage = (event) => {
                            if (event.data.command === 'endOfAudio') { return; }
                            if (event.data.type === 'clear') { 
                                this.writeIndex = 0; 
                                this.readIndex = 0; 
                                this.isPlaying = false; 
                                this.buffer.fill(0); 
                                return; 
                            }
                            
                            const int16Samples = new Int16Array(event.data);
                            for (let i = 0; i < int16Samples.length; i++) {
                                this.buffer[this.writeIndex] = int16Samples[i] / 32768; 
                                this.writeIndex = (this.writeIndex + 1) % this.bufferSize;
                            }
                            if (!this.isPlaying && int16Samples.length > 0) { this.isPlaying = true; }
                        };
                    }
                    
                    process(inputs, outputs, parameters) {
                        const output = outputs[0];
                        const channelCount = output.length;
                        const frames = output[0].length;
                        const step = this.TARGET_SAMPLE_RATE / sampleRate;
            
                        for (let i = 0; i < frames; i++) {
                            let available = this.writeIndex - this.readIndex;
                            if (available < 0) available += this.bufferSize;
                
                            if (available < step && this.isPlaying) {
                                if (available <= 0.1) { 
                                    this.isPlaying = false;
                                    this.port.postMessage({ type: 'playback_complete' });
                                }
                            }
                
                            if (this.isPlaying && available >= step) {
                                const idx = Math.floor(this.readIndex);
                                const val = this.buffer[idx];
                                for (let c = 0; c < channelCount; c++) {
                                    output[c][i] = val;
                                }
                                this.readIndex = (this.readIndex + step);
                                if (this.readIndex >= this.bufferSize) {
                                    this.readIndex -= this.bufferSize;
                                }
                            } else {
                                for (let c = 0; c < channelCount; c++) {
                                    output[c][i] = 0;
                                }
                            }
                        }
                        return true;
                    }
                }
                registerProcessor('pcm-player-processor', PCMPlayerProcessor);
            `;

            const recBlob = new Blob([pcmRecorderProcessor], { type: 'application/javascript' });
            this._inputWorkletUrl = URL.createObjectURL(recBlob);

            const playBlob = new Blob([pcmPlayerProcessor], { type: 'application/javascript' });
            this._outputWorkletUrl = URL.createObjectURL(playBlob);

            await context.audioWorklet.addModule(this._inputWorkletUrl);
            await context.audioWorklet.addModule(this._outputWorkletUrl);

            logger.info("GlobalAudio: Worklet modules registered.");
        })();

        return this._modulesReady;
    }
}

export const globalAudio = GlobalAudio.getInstance();

/**
 * Converts an ArrayBuffer to a Base64 string.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
}

/**
 * Converts a Base64 string back to an ArrayBuffer.
 */
export function base64ToArray(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
}

// Downsample helper
export function downsampleBuffer(buffer: Float32Array, inputSampleRate: number, targetSampleRate: number): Float32Array {
    if (targetSampleRate === inputSampleRate) {
        return buffer;
    }
    if (targetSampleRate > inputSampleRate) {
        return buffer; // Upsampling not supported/needed for this use case
    }

    const sampleRateRatio = inputSampleRate / targetSampleRate;
    const newLength = Math.round(buffer.length / sampleRateRatio);
    const result = new Float32Array(newLength);
    let offsetResult = 0;
    let offsetBuffer = 0;

    while (offsetResult < result.length) {
        const nextOffsetBuffer = Math.round((offsetResult + 1) * sampleRateRatio);

        // Simple averaging (Linear Interpolation is better but expensive, Avg is fine for voice)
        let accum = 0, count = 0;
        for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
            accum += buffer[i];
            count++;
        }

        result[offsetResult] = count > 0 ? accum / count : 0;
        offsetResult++;
        offsetBuffer = nextOffsetBuffer;
    }

    return result;
}

/**
 * Converts Float32 audio samples to 16-bit PCM.
 */
export function convertFloat32ToPCM(inputData: Float32Array): ArrayBuffer {
    const pcm16 = new Int16Array(inputData.length);
    for (let i = 0; i < inputData.length; i++) {
        // Multiply by 0x7fff (32767) to scale float to 16-bit range
        // Clamp keys
        let s = Math.max(-1, Math.min(1, inputData[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return pcm16.buffer;
}

// Your original audio-utils might have these.
// If not, you can remove them or implement them.
// Unused functions (createBlob, decode, decodeAudioData) removed.
