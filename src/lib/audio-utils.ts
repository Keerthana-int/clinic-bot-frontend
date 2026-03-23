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

/**
 * Converts Float32 audio samples to 16-bit PCM.
 */
export function convertFloat32ToPCM(inputData: Float32Array): ArrayBuffer {
  const pcm16 = new Int16Array(inputData.length);
  for (let i = 0; i < inputData.length; i++) {
    // Multiply by 0x7fff (32767) to scale float to 16-bit range
    pcm16[i] = inputData[i] * 0x7fff;
  }
  return pcm16.buffer;
}

// Your original audio-utils might have these.
// If not, you can remove them or implement them.
export function createBlob(data: Float32Array): Blob {
  // This is a placeholder. The @google/genai SDK had a specific
  // implementation. For WebSocket, we are not using this function.
  // We use arrayBufferToBase64(convertFloat32ToPCM(data)) instead.
  // You can safely remove this function if it's not used elsewhere.
  console.warn("createBlob function is not implemented for WebSocket flow.");
  return new Blob([data]);
}

export function decode(base64: string): ArrayBuffer {
  return base64ToArray(base64);
}

export async function decodeAudioData(
  arrayBuffer: ArrayBuffer, 
  context: AudioContext, 
  sampleRate: number, 
  channels: number
): Promise<AudioBuffer> {
  // This was used by the GenAI SDK's playAudio function.
  // We are now using an Audio Worklet for playback,
  // so this function is no longer needed for this component.
  console.warn("decodeAudioData is deprecated; using Audio Worklet player.");
  // A simple (and often incorrect) raw data to AudioBuffer conversion:
  const buffer = context.createBuffer(channels, arrayBuffer.byteLength / 2, sampleRate);
  const data = new Int16Array(arrayBuffer);
  const floatData = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) {
    floatData[i] = data[i] / 32768;
  }
  buffer.copyToChannel(floatData, 0);
  return buffer;
}