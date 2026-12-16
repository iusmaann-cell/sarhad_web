"use client";

/**
 * Shared state for new-order alerts across the whole back office: whether the
 * sound is on (remembered on this device), the audio output, and the paid or
 * cash orders still waiting to be accepted in any of the staff member's branches.
 */

export type PendingAlert = {
  id: string;
  order_number: number;
  branch_id: string;
  created_at: string;
};

type State = { sound: boolean; blocked: boolean; pending: PendingAlert[] };

const KEY = "sarhad_sound";
let state: State = { sound: false, blocked: false, pending: [] };
let ctx: AudioContext | null = null;
const listeners = new Set<() => void>();
const serverState: State = { sound: false, blocked: false, pending: [] };

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const getSnapshot = () => state;
export const getServerSnapshot = () => serverState;

/** A loud three-note bell, played twice, made with Web Audio (no file to host). */
function bell(c: AudioContext) {
  const start = c.currentTime + 0.05;
  const notes = [988, 1319, 1568];
  for (let round = 0; round < 2; round++) {
    notes.forEach((freq, i) => {
      const t = start + round * 0.9 + i * 0.18;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.8, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(gain).connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }
}

/** Browsers start audio "suspended" until the page is clicked: resume it on the first tap. */
function unlockOnGesture() {
  const unlock = () => {
    void ctx?.resume().then(() => set({ blocked: ctx?.state !== "running" }));
  };
  window.addEventListener("pointerdown", unlock, { once: true, capture: true });
  window.addEventListener("keydown", unlock, { once: true, capture: true });
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) return null;
  if (!ctx || ctx.state === "closed") ctx = new AudioContext();
  return ctx;
}

/** Called once on load: brings back the device's last choice. */
export function initSound() {
  if (typeof window === "undefined" || state.sound) return;
  if (window.localStorage.getItem(KEY) !== "on") return;
  const c = ensureContext();
  if (!c) return;
  set({ sound: true, blocked: c.state !== "running" });
  if (c.state !== "running") unlockOnGesture();
}

/** Turned on from a click, so the browser lets it play straight away. */
export function setSound(on: boolean) {
  if (on) {
    const c = ensureContext();
    if (!c) return;
    window.localStorage.setItem(KEY, "on");
    void c.resume().then(() => set({ blocked: c.state !== "running" }));
    set({ sound: true });
    bell(c);
  } else {
    window.localStorage.setItem(KEY, "off");
    set({ sound: false, blocked: false });
  }
}

export function ring() {
  if (!state.sound) return;
  const c = ensureContext();
  if (!c) return;
  if (c.state !== "running") {
    void c.resume();
    set({ blocked: true });
    return;
  }
  bell(c);
}

export function setPending(pending: PendingAlert[]) {
  set({ pending });
}
