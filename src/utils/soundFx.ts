const SOUND_PREF_KEY = 'tamilan_sound_enabled_v1';

export type SwitchSoundKind = 'on' | 'off' | 'back';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {
        // Browser autoplay policy may defer audio until user gesture
      });
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(SOUND_PREF_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function playSwitchSound(kind: SwitchSoundKind): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playTone = (
      freqStart: number,
      freqEnd: number,
      startOffset: number,
      duration: number,
      gainPeak: number,
      wave: OscillatorType = 'triangle'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freqStart, now + startOffset);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        now + startOffset + duration
      );

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(gainPeak, now + startOffset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'on') {
      // Crisp ascending activation chime
      playTone(540, 680, 0, 0.08, 0.14, 'triangle');
      playTone(760, 1080, 0.06, 0.14, 0.16, 'sine');
    } else if (kind === 'off') {
      // Soft descending click
      playTone(460, 260, 0, 0.11, 0.11, 'triangle');
    } else {
      // Distinct rewind double-blip for Switch Back
      playTone(620, 460, 0, 0.075, 0.12, 'triangle');
      playTone(500, 360, 0.07, 0.1, 0.12, 'sine');
    }
  } catch {
    // Ignore audio synthesis errors on locked environments
  }
}
