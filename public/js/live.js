// Live captions: phone on the table, ~4 s mic chunks become big English captions.
import { escapeHtml, langName } from "./api.js";
import { icon } from "./icons.js";
import { createCapture } from "./capture.js";
import { introHtml } from "./intro.js";

const SIZES = ["a1", "a2", "a3"];
const LIVE_SAMPLES = ["samples/live-family-1.mp3", "samples/live-family-2.mp3", "samples/live-family-3.mp3", "samples/live-family-4.mp3"];

export function initLive(root, ctx) {
  root.innerHTML = `
    ${introHtml({
      id: "live",
      who: "Family · friends · work",
      title: "People talking around you",
      hint: "Put the phone on the table and press <strong>Start</strong>. Whatever people say shows up in English.",
      aside: `<div class="seg size-seg" role="group" aria-label="Caption size">
        <button type="button" class="seg-btn" data-size="a1" data-testid="font-a1" aria-label="Normal text">A</button>
        <button type="button" class="seg-btn active" data-size="a2" data-testid="font-a2" aria-label="Large text">A+</button>
        <button type="button" class="seg-btn" data-size="a3" data-testid="font-a3" aria-label="Largest text">A++</button>
      </div>`,
    })}
    <div class="captions size-a2" id="captions" data-testid="captions" aria-live="polite">
      <div class="empty" id="live-empty" data-testid="live-empty">
        <p><strong>Nothing to read yet.</strong><br>Press Start when people begin talking. Their words appear here in big English text.</p>
        <button class="try-btn" type="button" id="live-sample" data-testid="live-sample">${icon("play")}<span>Try with a sample voice</span></button>
        <p class="try-note">No mic needed. Uses a short recorded family conversation.</p>
      </div>
    </div>
    <div class="live-controls">
      <div class="listening" id="live-status" data-testid="live-status" data-state="idle">
        <span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="listening-text">Ready</span>
      </div>
      <button class="big-btn start" type="button" id="live-start" data-testid="live-start">${icon("mic")}<span>Start</span></button>
      <button class="big-btn stop" type="button" id="live-stop" data-testid="live-stop" hidden>${icon("stop")}<span>Stop</span></button>
    </div>`;

  const list = root.querySelector("#captions");
  const status = root.querySelector("#live-status");
  const statusText = status.querySelector(".listening-text");
  const bars = [...status.querySelectorAll(".meter i")];
  const startBtn = root.querySelector("#live-start");
  const stopBtn = root.querySelector("#live-stop");
  let busy = false;
  let active = false;

  const setStatus = (state, text) => { status.dataset.state = state; statusText.textContent = text; };
  const refreshStatus = () => {
    if (!active) return setStatus("idle", "Ready");
    setStatus(busy ? "busy" : "listening", busy ? "Listening · writing captions…" : "Listening…");
  };

  function addCaption({ english, original, language, warning }) {
    root.querySelector("#live-empty")?.remove();
    const item = document.createElement("div");
    item.className = "caption";
    item.setAttribute("data-testid", "caption");
    const orig = original && original !== english
      ? `<p class="cap-orig"><span class="lang-tag">${escapeHtml(langName(language))}</span>${english ? escapeHtml(original) : escapeHtml(warning || "Translation unavailable.")}</p>` : "";
    item.innerHTML = `<p class="cap-en">${escapeHtml(english || original)}</p>${orig}`;
    list.appendChild(item);
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }

  const capture = createCapture({
    onCaption: addCaption,
    onError: (error) => ctx.toast(error.message),
    onBusy: (value) => { busy = value; refreshStatus(); },
    onLevel: (rms) => {
      const level = Math.min(1, rms * 14);
      bars.forEach((bar, i) => { bar.style.transform = `scaleY(${Math.max(0.2, level * (0.6 + ((i * 37) % 5) / 10))})`; });
    },
  });

  function setRunning(on) {
    active = on;
    startBtn.hidden = on;
    stopBtn.hidden = !on;
    refreshStatus();
  }

  startBtn.addEventListener("click", async () => {
    setRunning(true);
    try {
      await capture.startMic();
    } catch (error) {
      setRunning(false);
      ctx.toast(error.message, 4500);
    }
  });
  stopBtn.addEventListener("click", () => {
    capture.stopMic();
    capture.stopSamples();
    setRunning(false);
  });
  root.querySelector("#live-sample").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.querySelector("span:last-child").textContent = "Sample running, English coming…";
    setRunning(true);
    await capture.playSamples(LIVE_SAMPLES);
    if (!capture.listening) setRunning(false);
    if (button.isConnected) { // nothing came back: let them try again
      button.disabled = false;
      button.querySelector("span:last-child").textContent = "Try with a sample voice";
    }
  });
  root.querySelectorAll("[data-size]").forEach((button) => button.addEventListener("click", () => {
    root.querySelectorAll("[data-size]").forEach((b) => b.classList.toggle("active", b === button));
    SIZES.forEach((size) => list.classList.toggle(`size-${size}`, size === button.dataset.size));
  }));

  return {
    onHide() { if (active) stopBtn.click(); },
    addCaption,
    playSample: () => root.querySelector("#live-sample")?.click(),
  };
}
