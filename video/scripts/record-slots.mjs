// Per-slot cue tables for record.mjs, taken from video/README-recording.md. Times are scene seconds.
// Each slot also has checks that read the run's log (events/api/actions) and flag timing problems.

// getUserMedia takes 0.3-1.1 s in headless Chromium and the fake-mic file starts when it resolves.
// Mic taps happen this much early; record.mjs then re-anchors scene time on the real open (micOpenAt).
const MIC_OPEN_LATENCY_S = 0.5;

const tap = (testId) => (page) => page.getByTestId(testId).tap({ timeout: 3000 });
const scrollTo = (testId) => (page) => page.evaluate((id) => {
  document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
}, testId);

const byType = (r, type) => r.events.filter((e) => e.type === type);
const check = (name, ok, detail) => ({ name, ok: Boolean(ok), detail });

function translationCheck(r, id, deadline) {
  const done = byType(r, "translation").find((e) => e.id === id && e.state !== "loading");
  if (!done) return [check(`${id} result shown by ${deadline}`, false, "no result at all")];
  const english = done.state === "done" && !/Translation unavailable|Couldn't read/i.test(done.text);
  return [
    check(`${id} result shown by ${deadline}`, done.t <= deadline, `${done.state} at ${done.t} s`),
    check(`${id} shows English`, english, done.text.slice(0, 120)),
  ];
}

function micChecks(r, openAt, expectedOnsets) {
  const open = byType(r, "gum-open")[0];
  const out = [check(`mic opens at ${openAt}`, open && Math.abs(open.t - openAt) <= 0.1, open ? `opened at ${open.t} s` : "mic never opened")];
  const onsets = byType(r, "mic-onset");
  expectedOnsets.forEach((want, i) => {
    const near = onsets.reduce((best, e) => (!best || Math.abs(e.t - want) < Math.abs(best.t - want) ? e : best), null);
    out.push(check(`speech ${i + 1} heard at ${want}`, near && Math.abs(near.t - want) <= 0.35,
      near ? `heard at ${near.t} s (${near.sinceOpen} s after mic open)` : "no speech heard"));
  });
  return out;
}

export const SLOTS = {
  read: {
    length: 39.5,
    hash: "read",
    mic: null,
    readyTestId: "msg-m7",
    cues: [
      { t: 5.0, label: "tap Flow bubble", run: tap("flow-bubble") },
      { t: 7.0, label: "tap m1 (Ranjit da, Bengali)", run: tap("msg-m1") },
      { t: 10.5, label: "tap m3 (Pooja, Hinglish)", run: tap("msg-m3") },
      { t: 14.5, label: "scroll m2 into view", run: scrollTo("msg-m2") },
      { t: 18.3, label: "tap m2 voice note (play)", run: tap("play-m2") },
      { t: 28.4, label: "scroll m7 into view", run: scrollTo("msg-m7") },
      { t: 31.3, label: "tap m7 voice note (play)", run: tap("play-m7") },
    ],
    checks: (r) => [
      ...translationCheck(r, "m1", 14.0),
      ...translationCheck(r, "m3", 14.5),
      ...translationCheck(r, "m2", 28.0),
      ...translationCheck(r, "m7", 39.5),
    ],
  },

  live: {
    length: 34.4,
    hash: "live",
    mic: "live-mic.wav",
    readyTestId: "live-start",
    cues: [
      { t: 8.5 - MIC_OPEN_LATENCY_S, label: "tap Start (mic opens at 8.5)", micOpenAt: 8.5, run: tap("live-start") },
      // No A++ tap at 29: at the largest size the first captions scroll out of view before 33.6.
    ],
    checks: (r) => {
      const caps = byType(r, "caption");
      const inSlot = caps.filter((c) => c.t <= 33.6);
      return [
        ...micChecks(r, 8.5, [9.7, 16.8, 22.5]),
        check("first caption", caps.length > 0, caps.length ? `at ${caps[0].t} s` : "none"),
        check("captions on screen by 33.6", inSlot.length >= 3, `${inSlot.length} (${caps.map((c) => c.t).join(", ")})`),
        check("captions show English", caps.length && caps.every((c) => !/Translation unavailable/i.test(c.text)), caps.map((c) => c.text.slice(0, 60)).join(" | ")),
      ];
    },
  },

  call: {
    length: 34.4,
    hash: "call",
    mic: "call-mic.wav",
    readyTestId: "call-listen-start",
    stubReplyAudio: true,
    cues: [
      { t: 2.0 - MIC_OPEN_LATENCY_S, label: "tap Listen (mic opens at 2.0)", micOpenAt: 2.0, run: tap("call-listen-start") },
      // README cue is 23.0; tapping at 22.3 ("He taps a reply") leaves more room for the reply round trip.
      // The app's self-echo guard drops any mic chunk that starts before (reply playback end + 0.3 s).
      // With playback stubbed, that is reply arrival + 0.3 s, so the reply must land before ~25.7 s or the
      // 26-30 s chunk holding call-customer-3 is dropped.
      { t: 22.3, label: "tap reply chip 0 (I'm at the gate)", run: tap("reply-chip-0") },
    ],
    checks: (r) => {
      const caps = byType(r, "call-caption");
      const reply = byType(r, "reply-shown")[0];
      const chunkStarts = byType(r, "chunk-start").map((e) => e.t);
      const lastChunk = chunkStarts.filter((t) => t <= 27.3).pop();
      const replyApi = r.api.filter((a) => a.path === "/api/reply");
      return [
        ...micChecks(r, 2.0, [10.1, 14.1, 27.3]),
        check("one reply request", replyApi.length === 1, `${replyApi.length} request(s)`),
        check("reply shown by 25.1", reply && reply.t <= 25.1, reply ? `at ${reply.t} s: ${reply.text}` : "never"),
        check("reply lands before echo guard eats customer-3 chunk",
          reply && lastChunk !== undefined && reply.t + 0.3 < lastChunk,
          reply ? `reply ${reply.t} s + 0.3 vs chunk start ${lastChunk} s` : "no reply"),
        check("customer-3 caption by 33.4", caps.some((c) => c.t > 28 && c.t <= 33.4), caps.map((c) => c.t).join(", ") || "none"),
        check("captions show English", caps.length && caps.every((c) => !/Translation unavailable/i.test(c.text)), caps.map((c) => c.text.slice(0, 60)).join(" | ")),
      ];
    },
  },
};
