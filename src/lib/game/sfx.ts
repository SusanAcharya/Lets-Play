/** Subtle Web Audio SFX — no asset files needed. */

type SfxName = "select" | "confirm" | "safe" | "hit" | "win" | "turn" | "copy";

let ctx: AudioContext | null = null;
let unlocked = false;

function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

export async function unlockAudio() {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === "suspended") {
    try {
      await audio.resume();
    } catch {
      /* ignore */
    }
  }
  unlocked = audio.state === "running";
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gain = 0.045,
  delay = 0,
) {
  const audio = getCtx();
  if (!audio || !unlocked) return;

  const t0 = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g);
  g.connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function playSfx(name: SfxName) {
  void unlockAudio().then(() => {
    switch (name) {
      case "select":
        tone(520, 0.06, "sine", 0.03);
        break;
      case "confirm":
        tone(380, 0.08, "triangle", 0.04);
        tone(560, 0.1, "sine", 0.035, 0.05);
        break;
      case "safe":
        tone(440, 0.09, "sine", 0.04);
        tone(660, 0.12, "sine", 0.035, 0.07);
        break;
      case "hit":
        tone(180, 0.18, "sawtooth", 0.035);
        tone(120, 0.22, "triangle", 0.03, 0.04);
        break;
      case "win":
        tone(523, 0.12, "sine", 0.04);
        tone(659, 0.12, "sine", 0.04, 0.1);
        tone(784, 0.18, "sine", 0.045, 0.2);
        break;
      case "turn":
        tone(600, 0.07, "sine", 0.028);
        tone(900, 0.08, "sine", 0.022, 0.06);
        break;
      case "copy":
        tone(700, 0.05, "sine", 0.025);
        break;
    }
  });
}
