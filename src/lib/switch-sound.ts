/**
 * A short mechanical "click" for the light switch, made with the Web Audio API.
 * It is optional: it does nothing when audio is unavailable, when the user prefers reduced
 * motion, or when the browser blocks playback. Errors never reach the UI.
 */

let sharedContext: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const legacy = (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return window.AudioContext ?? legacy ?? null;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function playSwitchClick(): void {
  if (prefersReducedMotion()) return;

  try {
    const AudioContextConstructor = getAudioContextConstructor();
    if (!AudioContextConstructor) return;

    sharedContext ??= new AudioContextConstructor();
    const context = sharedContext;
    if (context.state === "suspended") {
      context.resume().catch(() => undefined);
    }

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(1800, now);
    oscillator.frequency.exponentialRampToValueAtTime(600, now + 0.03);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.05);
  } catch {
    // Audio is decorative. Ignore failures such as blocked autoplay or missing support.
  }
}
