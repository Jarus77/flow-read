// Pure UI logic from public/js: the call clock (bug: timer kept counting after End call) and the welcome gate.
import test from "node:test";
import assert from "node:assert/strict";
import { createCallClock, formatClock } from "../public/js/clock.js";
import { shouldShowWelcome, WELCOME_KEY } from "../public/js/welcome.js";

function fakeTimers() {
  let t = 0;
  const live = new Set();
  let nextId = 1;
  return {
    now: () => t,
    advance: (ms) => { t += ms; },
    every: () => { const id = nextId++; live.add(id); return id; },
    cancel: (id) => live.delete(id),
    live,
  };
}

test("formatClock pads minutes and seconds", () => {
  assert.equal(formatClock(0), "00:00");
  assert.equal(formatClock(35_900), "00:35");
  assert.equal(formatClock(125_000), "02:05");
  assert.equal(formatClock(-5), "00:00");
});

test("call clock runs only between start and stop", () => {
  const timers = fakeTimers();
  const ticks = [];
  const clock = createCallClock({ onTick: (s) => ticks.push(s), now: timers.now, every: timers.every, cancel: timers.cancel });
  assert.equal(clock.ticking, false);
  assert.equal(clock.start(), true);
  assert.equal(clock.ticking, true);
  timers.advance(35_000);
  assert.equal(clock.stop(), 35_000);
  assert.equal(clock.ticking, false);
  assert.equal(timers.live.size, 0);
  timers.advance(10_000);
  assert.equal(clock.elapsedMs, 35_000, "time is frozen after End call");
  assert.deepEqual(ticks.at(-1), { active: false, ended: true, elapsedMs: 35_000 });
});

test("starting again begins a fresh call", () => {
  const timers = fakeTimers();
  const clock = createCallClock({ onTick: () => {}, now: timers.now, every: timers.every, cancel: timers.cancel });
  clock.start();
  timers.advance(5_000);
  clock.stop();
  timers.advance(60_000);
  clock.start();
  assert.equal(clock.elapsedMs, 0);
  assert.equal(clock.start(), false, "second start during a call is ignored");
});

test("hiding the tab leaves no interval running but keeps call time", () => {
  const timers = fakeTimers();
  const clock = createCallClock({ onTick: () => {}, now: timers.now, every: timers.every, cancel: timers.cancel });
  clock.start();
  clock.setVisible(false);
  assert.equal(timers.live.size, 0);
  timers.advance(20_000);
  clock.setVisible(true);
  assert.equal(timers.live.size, 1);
  assert.equal(clock.elapsedMs, 20_000);
  clock.stop();
  clock.setVisible(false);
  clock.setVisible(true);
  assert.equal(timers.live.size, 0, "no interval after the call ended");
});

test("welcome shows on first visit, never with ?demo=1, not after dismissal", () => {
  const store = (value) => ({ getItem: (key) => (key === WELCOME_KEY ? value : null) });
  assert.equal(shouldShowWelcome("", store(null)), true);
  assert.equal(shouldShowWelcome("?demo=1", store(null)), false);
  assert.equal(shouldShowWelcome("?x=2&demo=1", store(null)), false);
  assert.equal(shouldShowWelcome("", store("1")), false);
  assert.equal(shouldShowWelcome("", { getItem: () => { throw new Error("blocked"); } }), true);
  assert.equal(shouldShowWelcome("", null), true);
});
