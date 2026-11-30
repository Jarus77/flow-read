// Call clock: counts only while a call is active, and only ticks while the Call tab is on screen.
// Elapsed time comes from timestamps, so hiding the tab (which stops the interval) never loses time.

export function formatClock(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function createCallClock({ onTick, now = () => Date.now(), every = setInterval, cancel = clearInterval, periodMs = 1000 }) {
  let startedAt = null;
  let endedAt = null;
  let handle = null;
  let visible = true;

  const isActive = () => startedAt !== null && endedAt === null;
  const elapsed = () => (startedAt === null ? 0 : (endedAt ?? now()) - startedAt);
  const emit = () => onTick({ active: isActive(), ended: endedAt !== null, elapsedMs: elapsed() });
  const syncTimer = () => {
    const wanted = isActive() && visible;
    if (wanted && handle === null) handle = every(emit, periodMs);
    if (!wanted && handle !== null) {
      cancel(handle);
      handle = null;
    }
  };

  return {
    // Starts a fresh call. Returns false if a call is already running.
    start() {
      if (isActive()) return false;
      startedAt = now();
      endedAt = null;
      syncTimer();
      emit();
      return true;
    },
    // Ends the call and freezes the time. Returns the call length in ms (0 if no call was running).
    stop() {
      if (!isActive()) return 0;
      endedAt = now();
      syncTimer();
      emit();
      return elapsed();
    },
    setVisible(value) {
      visible = Boolean(value);
      syncTimer();
      if (visible) emit();
    },
    get active() { return isActive(); },
    get ended() { return endedAt !== null; },
    get elapsedMs() { return elapsed(); },
    get ticking() { return handle !== null; },
  };
}
