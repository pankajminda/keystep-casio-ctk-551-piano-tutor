/**
 * Low-latency AudioWorkletProcessor for KeyStep live piano microphone capture.
 * Runs off the main UI thread so React renders and Falling Notes animations never cause audio jitter.
 * Accumulates exact 512-sample (~10.7ms @ 48kHz) hops and transfers zero-copy Float32Array chunks.
 */
class KeyStepPitchProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const hop = options?.processorOptions?.hopSize;
    this.hopSize = typeof hop === 'number' && hop >= 128 && hop <= 2048 ? hop : 512;
    this.buffer = new Float32Array(this.hopSize);
    this.writeOffset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const channel = input[0];
    if (!channel || channel.length === 0) return true;

    let srcIdx = 0;
    while (srcIdx < channel.length) {
      const space = this.hopSize - this.writeOffset;
      const toCopy = Math.min(space, channel.length - srcIdx);
      this.buffer.set(channel.subarray(srcIdx, srcIdx + toCopy), this.writeOffset);
      this.writeOffset += toCopy;
      srcIdx += toCopy;

      if (this.writeOffset >= this.hopSize) {
        const chunk = this.buffer;
        this.buffer = new Float32Array(this.hopSize);
        this.writeOffset = 0;
        this.port.postMessage(chunk, [chunk.buffer]);
      }
    }

    return true;
  }
}

registerProcessor('keystep-pitch-processor', KeyStepPitchProcessor);
