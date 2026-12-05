const SOUND_STORAGE_KEY = "flora:v1:sound-enabled";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent("flora-sound-change", { detail: enabled }));
  } catch {
    // Ignore storage errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export async function playStepTransitionSound(): Promise<void> {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") return;

    playTone(ctx, 523.25, 0, 0.14, 0.03); // C5 soft
    playTone(ctx, 659.25, 0.06, 0.18, 0.025); // E5 soft
  } catch {
    // Respect autoplay restrictions silently
  }
}

export async function playBrandRevealSound(): Promise<void> {
  if (!isSoundEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") return;

    // Gentle warm pastel chime (C5 -> E5 -> G5 -> B5)
    playTone(ctx, 523.25, 0.0, 0.35, 0.025);
    playTone(ctx, 659.25, 0.1, 0.38, 0.025);
    playTone(ctx, 783.99, 0.2, 0.45, 0.022);
    playTone(ctx, 987.77, 0.32, 0.55, 0.015);
  } catch {
    // Respect autoplay restrictions silently
  }
}
