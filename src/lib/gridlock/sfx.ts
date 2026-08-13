/** Subtle Web Audio SFX for Grid Lock — no asset files. */

type SfxName =
  | "select"
  | "move"
  | "burn"
  | "win"
  | "lose"
  | "turn"
  | "copy"
  | "join";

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
  gain = 0.04,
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
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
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
        tone(640, 0.05, "sine", 0.025);
        break;
      case "move":
        tone(320, 0.07, "triangle", 0.032);
        tone(480, 0.09, "sine", 0.028, 0.05);
        break;
      case "burn":
        tone(210, 0.14, "sawtooth", 0.022);
        tone(140, 0.18, "triangle", 0.02, 0.04);
        break;
      case "win":
        tone(523, 0.1, "sine", 0.035);
        tone(659, 0.11, "sine", 0.035, 0.09);
        tone(784, 0.16, "sine", 0.04, 0.18);
        break;
      case "lose":
        tone(280, 0.14, "triangle", 0.03);
        tone(200, 0.2, "sine", 0.028, 0.1);
        break;
      case "turn":
        tone(560, 0.06, "sine", 0.024);
        tone(840, 0.07, "sine", 0.02, 0.05);
        break;
      case "copy":
        tone(720, 0.045, "sine", 0.022);
        break;
      case "join":
        tone(440, 0.07, "sine", 0.03);
        tone(660, 0.1, "sine", 0.028, 0.06);
        break;
    }
  });
}
