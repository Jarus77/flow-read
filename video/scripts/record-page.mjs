// In-page instrumentation for the demo recording driver (record.mjs). Injected with addInitScript
// before any app code runs. Everything reports through window.__recLog (a Playwright binding).
// - logs getUserMedia call/open times and speech onsets heard on the (fake) mic stream
// - logs every MediaRecorder chunk start (the app cuts a new 4 s chunk each time)
// - logs translations, captions, call captions, reply translations and toasts as they appear
// - hides the key banner and toasts so they never cover the recorded content
// - marks the first-visit welcome card as seen (record.mjs also loads the app with ?demo=1)
// - optionally stubs playback of the reply TTS (data: URL audio) so it "ends" at once: the recording
//   can't capture app audio anyway, and real playback would extend the app's self-echo guard window

export function pageInstrumentation({ stubReplyAudio }) {
  // Belt and braces with ?demo=1 in record.mjs: mark the first-visit welcome card as already seen.
  try { localStorage.setItem("flow-welcome-seen", "1"); } catch { /* opaque origin (about:blank) */ }

  const log = (type, data = {}) => {
    try { window.__recLog({ type, at: Date.now(), ...data }); } catch { /* binding not ready */ }
  };

  const ONSET_RMS = 0.01;
  const ONSET_GAP_MS = 500;
  const media = navigator.mediaDevices;
  if (media?.getUserMedia) {
    const original = media.getUserMedia.bind(media);
    media.getUserMedia = async (constraints) => {
      log("gum-call");
      const stream = await original(constraints);
      const openedAt = Date.now();
      log("gum-open");
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        let lastLoud = 0;
        setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          const now = Date.now();
          if (Math.sqrt(sum / buf.length) > ONSET_RMS) {
            if (now - lastLoud > ONSET_GAP_MS) log("mic-onset", { sinceOpen: (now - openedAt) / 1000 });
            lastLoud = now;
          }
        }, 20);
      } catch (error) {
        log("onset-error", { message: String(error) });
      }
      return stream;
    };
  }

  if (window.MediaRecorder) {
    const start = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function patchedStart(...args) {
      log("chunk-start");
      return start.apply(this, args);
    };
  }

  if (stubReplyAudio) {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function patchedPlay() {
      if (String(this.src).startsWith("data:audio")) {
        log("reply-audio", { base64Chars: this.src.length });
        setTimeout(() => this.dispatchEvent(new Event("ended")), 30);
        return Promise.resolve();
      }
      return play.call(this);
    };
  }

  const seen = new WeakMap();
  const once = (el, key, value, emit) => {
    if (seen.get(el)?.[key] === value) return;
    seen.set(el, { ...(seen.get(el) || {}), [key]: value });
    emit();
  };
  const text = (el) => (el?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 400);

  function scan() {
    document.querySelectorAll('[data-testid^="translation-"]').forEach((el) => {
      const state = ["done", "error", "loading"].find((c) => el.classList.contains(c));
      if (state) once(el, "state", state, () => log("translation", { id: el.dataset.testid.slice(12), state, text: text(el) }));
    });
    document.querySelectorAll('[data-testid="caption"], [data-testid="call-caption"]').forEach((el) => {
      once(el, "added", true, () => log(el.dataset.testid, { text: text(el) }));
    });
    document.querySelectorAll('[data-testid="call-reply"] .me-tr').forEach((el) => {
      if (!el.classList.contains("pending")) {
        once(el, "settled", true, () => log("reply-shown", { error: el.classList.contains("err"), text: text(el) }));
      }
    });
    const toast = document.getElementById("toast");
    if (toast && !toast.hidden && toast.textContent) once(toast, "text", toast.textContent, () => log("toast", { text: toast.textContent }));
    const banner = document.getElementById("banner");
    if (banner && !banner.hidden) once(banner, "text", text(banner), () => log("banner", { text: text(banner) }));
  }

  document.addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = "#banner, #toast, [data-testid=welcome] { display: none !important; } * { caret-color: transparent; -webkit-tap-highlight-color: transparent !important; }";
    document.head.appendChild(style);
    new MutationObserver(scan).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    scan();
  });
}
