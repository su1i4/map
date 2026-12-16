/**
 * Короткие звуки хода без файлов — генерируем через Web Audio.
 * Браузер разрешает звук только после первого действия пользователя, поэтому всё в try/catch.
 */
let ctx: AudioContext | null = null;

export type MoveSound = "move" | "capture" | "check" | "end";

export function playMoveSound(kind: MoveSound): void {
  if (typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = { move: 520, capture: 330, check: 880, end: 440 }[kind];
    const length = kind === "end" ? 0.35 : 0.08;
    osc.type = kind === "capture" ? "square" : "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(kind === "capture" ? 0.06 : 0.12, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + length + 0.02);
  } catch {
    // звук не критичен
  }
}

export function soundForSan(san: string, gameOver: boolean): MoveSound {
  if (gameOver) return "end";
  if (san.includes("+")) return "check";
  if (san.includes("x")) return "capture";
  return "move";
}
