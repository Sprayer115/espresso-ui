export type DetentDirection = 1 | -1;

let audioContext: AudioContext | null = null;
let muted = false;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;

  try {
    if (audioContext?.state === 'closed') {
      audioContext = null;
      noiseBuffer = null;
    }

    if (!audioContext) {
      const AudioContextConstructor =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextConstructor) return null;

      audioContext = new AudioContextConstructor({ latencyHint: 'interactive' });
    }

    // Construction/resume both happen synchronously inside the input event.
    if (audioContext.state === 'suspended') {
      void audioContext.resume().catch(() => {
        // A later user gesture can retry unlocking the same context.
      });
    }

    return audioContext;
  } catch {
    // Audio is optional feedback; unsupported or blocked audio must not stop input.
    return null;
  }
}

function getNoiseBuffer(context: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) {
    return noiseBuffer;
  }

  const length = Math.ceil(context.sampleRate * 0.025);
  noiseBuffer = context.createBuffer(1, length, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

function playClick(
  context: AudioContext,
  options: {
    duration: number;
    frequency: number;
    highpass: number;
    noiseGain: number;
    toneFrequency: number;
    toneGain: number;
  },
): void {
  try {
    const now = context.currentTime;
    const end = now + options.duration / 1000;

    const noise = context.createBufferSource();
    noise.buffer = getNoiseBuffer(context);

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(options.frequency, now);
    filter.Q.setValueAtTime(0.85, now);

    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(options.highpass, now);

    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(options.noiseGain, now + 0.0007);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, end);

    noise.connect(filter);
    filter.connect(highpass);
    highpass.connect(noiseGain);
    noiseGain.connect(context.destination);

    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(options.toneFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      options.toneFrequency * 0.72,
      end,
    );

    const toneGain = context.createGain();
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.exponentialRampToValueAtTime(options.toneGain, now + 0.0006);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(toneGain);
    toneGain.connect(context.destination);

    noise.start(now);
    noise.stop(end);
    oscillator.start(now);
    oscillator.stop(end);

    oscillator.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        highpass.disconnect();
        noiseGain.disconnect();
        oscillator.disconnect();
        toneGain.disconnect();
      } catch {
        // Nodes are already disposable once their short envelope has ended.
      }
    };
  } catch {
    // A context can close between events; silently degrade to no sound.
  }
}

function playTone(
  context: AudioContext,
  frequency: number,
  delayMs: number,
  durationMs: number,
  gain: number,
): void {
  try {
    const start = context.currentTime + delayMs / 1000;
    const end = start + durationMs / 1000;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end);
    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        envelope.disconnect();
      } catch {
        // The finished one-shot nodes can be left for garbage collection.
      }
    };
  } catch {
    // Optional confirmation feedback should never interrupt navigation.
  }
}

export function setMuted(value: boolean): void {
  muted = value;
}

export function isMuted(): boolean {
  return muted;
}

export function playDetentTick(direction: DetentDirection): void {
  const context = getAudioContext();
  if (!context) return;

  playClick(context, {
    duration: 12,
    frequency: direction > 0 ? 2850 : 2550,
    highpass: 900,
    noiseGain: 0.05,
    toneFrequency: direction > 0 ? 2050 : 1800,
    toneGain: 0.018,
  });
}

export function playPressDown(): void {
  const context = getAudioContext();
  if (!context) return;

  playClick(context, {
    duration: 16,
    frequency: 1050,
    highpass: 160,
    noiseGain: 0.045,
    toneFrequency: 210,
    toneGain: 0.035,
  });
}

export function playPressUp(): void {
  const context = getAudioContext();
  if (!context) return;

  playClick(context, {
    duration: 10,
    frequency: 1450,
    highpass: 320,
    noiseGain: 0.032,
    toneFrequency: 360,
    toneGain: 0.02,
  });
}

export function playLongPressConfirm(): void {
  const context = getAudioContext();
  if (!context) return;

  playTone(context, 660, 0, 55, 0.035);
  playTone(context, 880, 62, 75, 0.03);
}
