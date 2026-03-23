class PCMPlayerProcessor extends AudioWorkletProcessor {
    constructor() {
        super();
        this.bufferSize = 24000 * 60; // 1 minute buffer
        this.buffer = new Float32Array(this.bufferSize);
        this.writeIndex = 0;
        this.readIndex = 0;
        this.isPlaying = false;
        this.TARGET_SAMPLE_RATE = 24000;

        this.port.onmessage = (event) => {
            if (event.data.command === 'endOfAudio') {
                return;
            }
            if (event.data.type === 'clear') {
                this.writeIndex = 0;
                this.readIndex = 0;
                this.isPlaying = false;
                return;
            }

            // Expecting Int16Array standard PCM buffer from backend
            const int16Samples = new Int16Array(event.data);
            for (let i = 0; i < int16Samples.length; i++) {
                this.buffer[this.writeIndex] = int16Samples[i] / 32768;
                this.writeIndex = (this.writeIndex + 1) % this.bufferSize;
            }
            if (!this.isPlaying && int16Samples.length > 0) {
                this.isPlaying = true;
            }
        };
    }

    process(inputs, outputs, parameters) {
        const output = outputs[0];
        const channelCount = output.length;
        const frames = output[0].length;
        // sampleRate is part of AudioWorkletGlobalScope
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
