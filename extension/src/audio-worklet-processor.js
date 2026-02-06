/**
 * AudioWorklet processor: resample to 24kHz mono, encode PCM16.
 * Tab capture typically provides 48kHz stereo; we downsample to 24kHz mono.
 */
class PCMResamplerProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.targetSampleRate = options.processorOptions?.targetSampleRate ?? 24000;
    this.sourceSampleRate = sampleRate;
    this.ratio = this.targetSampleRate / this.sourceSampleRate;
    this.buffer = [];
    this.chunkSize = Math.floor(0.06 * this.targetSampleRate);
  }

  process(inputs) {
    const input = inputs[0];
    if (!input?.length || !input[0]?.length) return true;

    const numChannels = input.length;
    const frameCount = input[0].length;

    for (let i = 0; i < frameCount; i++) {
      let sample = 0;
      for (let ch = 0; ch < numChannels; ch++) {
        sample += input[ch][i] ?? 0;
      }
      sample /= numChannels;
      this.buffer.push(sample);
    }

    const downsampleFactor = Math.max(1, Math.round(this.sourceSampleRate / this.targetSampleRate));
    const decimated = [];
    for (let i = 0; i < this.buffer.length; i += downsampleFactor) {
      decimated.push(this.buffer[i] ?? 0);
    }
    const consumed = decimated.length * downsampleFactor;
    this.buffer = this.buffer.slice(consumed);

    while (decimated.length >= this.chunkSize) {
      const chunk = decimated.splice(0, this.chunkSize);
      const pcm16 = new Int16Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        const s = Math.max(-1, Math.min(1, chunk[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(pcm16.buffer, [pcm16.buffer]);
    }

    return true;
  }
}

registerProcessor('pcm-resampler-processor', PCMResamplerProcessor);
