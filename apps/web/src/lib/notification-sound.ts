let ctx: AudioContext | null = null;

function getContext() {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;

  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  ctx = new Ctor();
  return ctx;
}

// Optional warm-up on the first gesture. Returns a cleanup function.
export function enableNotificationSound() {
  if (typeof window === "undefined") return () => {};

  const events = ["pointerdown", "keydown", "touchstart", "click"] as const;

  const cleanup = () =>
    events.forEach((name) => window.removeEventListener(name, unlock));

  function unlock() {
    const c = getContext();
    if (!c) return;
    void c.resume().then(() => {
      if (c.state === "running") cleanup();
    });
  }

  events.forEach((name) =>
    window.addEventListener(name, unlock, { passive: true }),
  );
  return cleanup;
}

// Resolves true when a sound was played
export async function playNotificationSound() {
  const c = getContext();
  if (!c) return false;

  if (c.state !== "running") {
    try {
      await c.resume();
    } catch {}
  }

  if (c.state !== "running") {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[notification-sound] Blocked by the browser. Click the page once, then try again.",
      );
    }
    return false;
  }

  const now = c.currentTime;
  const tones: Array<[number, number]> = [
    [880, 0],
    [1318.5, 0.12],
  ];

  for (const [frequency, delay] of tones) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;

    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.35, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.4);

    osc.connect(gain).connect(c.destination);
    osc.start(now + delay);
    osc.stop(now + delay + 0.45);
  }

  return true;
}