// Call captions: customer speech -> English captions; quick replies are translated and spoken aloud.
import { apiPost, escapeHtml, langName, playBase64Audio } from "./api.js";
import { icon } from "./icons.js";
import { createCapture } from "./capture.js";
import { createCallClock, formatClock } from "./clock.js";
import { introHtml } from "./intro.js";

const QUICK_REPLIES = [
  "I'm at the gate.",
  "Coming in 2 minutes.",
  "Which floor?",
  "Please share location on WhatsApp.",
  "I am deaf, I read your words as text. Please speak slowly.",
];
const CALL_SAMPLES = ["samples/call-customer-1.mp3", "samples/call-customer-2.mp3", "samples/call-customer-3.mp3"];
const CHUNK_MS = 4000;

export function initCall(root, ctx) {
  root.innerHTML = `
    ${introHtml({
      id: "call",
      who: "Customers · shops · family",
      title: "Phone calls",
      hint: "Put the call on speaker. The caller's words show up in English. Tap a reply and the phone says it in their language.",
    })}
    <div class="call-card" id="call-card" data-testid="call-card" data-state="idle">
      <span class="call-avatar">${icon("user")}</span>
      <div class="call-who">
        <strong>Customer</strong>
        <span>+91 98xxx 41207 · Order #4821</span>
      </div>
      <div class="call-meta">
        <span class="call-timer" id="call-timer" data-testid="call-timer">00:00</span>
        <span class="badge">${icon("speaker")}Speaker</span>
      </div>
    </div>
    <div class="call-lang">
      <span>Customer speaks <strong id="call-lang" data-testid="call-lang">Hindi</strong></span>
      <button class="tiny-btn" type="button" id="call-sample" data-testid="call-sample">${icon("play")}Sample voice</button>
    </div>
    <div class="thread" id="call-thread" data-testid="call-thread" aria-live="polite">
      <div class="empty small" id="call-empty" data-testid="call-empty">
        <p><strong>No call yet.</strong> When a call comes in, put it on speaker and press <strong>Listen</strong>. The caller's words appear here in English.</p>
        <button class="try-btn" type="button" id="call-try-sample" data-testid="call-try-sample">${icon("play")}<span>Try with a sample voice</span></button>
        <p class="try-note">No mic needed. Uses a short recorded customer call.</p>
      </div>
    </div>
    <div class="chips" id="reply-chips" role="list">
      ${QUICK_REPLIES.map((text, i) => `<button class="chip" type="button" role="listitem" data-reply="${escapeHtml(text)}" data-testid="reply-chip-${i}">${escapeHtml(text)}</button>`).join("")}
    </div>
    <form class="reply-row" id="reply-form" autocomplete="off">
      <input id="reply-input" data-testid="reply-input" maxlength="300" placeholder="Type a reply in English…" aria-label="Type a reply in English">
      <button class="send-btn" type="submit" id="reply-send" data-testid="reply-send" aria-label="Speak reply">${icon("send")}</button>
    </form>
    <div class="call-controls">
      <div class="listening" id="call-status" data-testid="call-status" data-state="idle">
        <span class="meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <span class="listening-text">Not listening</span>
      </div>
      <button class="round-btn listen" type="button" id="call-listen-start" data-testid="call-listen-start">${icon("mic")}<span>Listen</span></button>
      <button class="round-btn listen on" type="button" id="call-listen-stop" data-testid="call-listen-stop" hidden>${icon("stop")}<span>Pause</span></button>
      <button class="round-btn end" type="button" id="call-end" data-testid="call-end" aria-label="End call">${icon("phoneOff")}</button>
    </div>`;

  const thread = root.querySelector("#call-thread");
  const status = root.querySelector("#call-status");
  const bars = [...status.querySelectorAll(".meter i")];
  const startBtn = root.querySelector("#call-listen-start");
  const stopBtn = root.querySelector("#call-listen-stop");
  const input = root.querySelector("#reply-input");
  let customerLang = "hi";
  let listening = false;
  let busy = false;
  let speakingUntil = 0;
  let sampleIndex = 0;
  const card = root.querySelector("#call-card");
  const timerEl = root.querySelector("#call-timer");
  const endBtn = root.querySelector("#call-end");

  const setStatus = () => {
    const idleText = clock.active ? "Paused" : clock.ended ? "Call ended" : "Not listening";
    const text = !listening ? idleText : busy ? "Listening · writing captions…" : "Listening to customer…";
    status.dataset.state = !listening ? "idle" : busy ? "busy" : "listening";
    status.querySelector(".listening-text").textContent = text;
  };

  function append(html, cls) {
    root.querySelector("#call-empty")?.remove();
    const node = document.createElement("div");
    node.className = `line ${cls}`;
    node.innerHTML = html;
    thread.appendChild(node);
    thread.scrollTo({ top: thread.scrollHeight, behavior: "smooth" });
    return node;
  }

  const clock = createCallClock({
    onTick: ({ active, ended, elapsedMs }) => {
      card.dataset.state = active ? "active" : ended ? "ended" : "idle";
      timerEl.textContent = !active && ended ? `Call ended · ${formatClock(elapsedMs)}` : formatClock(elapsedMs);
      endBtn.disabled = !active;
    },
  });
  endBtn.disabled = true;

  // A call starts on Listen or a sample voice. Starting after an ended call clears the old one.
  function beginCall() {
    if (clock.active) return;
    if (clock.ended) {
      thread.replaceChildren();
      root.querySelector("#call-lang").textContent = langName("hi");
      customerLang = "hi";
    }
    clock.start();
    setStatus();
  }

  function endCall() {
    capture.stopMic();
    capture.stopSamples();
    setListening(false);
    if (!clock.active) return;
    const ms = clock.stop();
    root.querySelector("#call-empty")?.remove();
    const note = document.createElement("div");
    note.className = "call-note";
    note.setAttribute("data-testid", "call-ended-note");
    note.setAttribute("role", "status");
    note.innerHTML = `<strong>Call ended · ${formatClock(ms)}</strong><span>Press Listen or Sample voice to start a new call.</span>`;
    thread.appendChild(note);
    thread.scrollTo({ top: thread.scrollHeight, behavior: "smooth" });
    setStatus();
  }

  function addCustomer({ english, original, language, warning }) {
    if (!clock.active) return; // late result from a call that already ended
    if (language === "hi" || language === "bn") {
      customerLang = language;
      root.querySelector("#call-lang").textContent = langName(language);
    }
    const node = append(`<span class="who">Customer</span>
      <p class="cap-en">${escapeHtml(english || original)}</p>
      ${original && original !== english ? `<p class="cap-orig">${escapeHtml(english ? original : warning || "Translation unavailable.")}</p>` : ""}`, "them");
    node.setAttribute("data-testid", "call-caption");
  }

  async function sendReply(text) {
    const clean = text.trim();
    if (!clean) return;
    const node = append(`<span class="who">You</span><p class="me-en">${escapeHtml(clean)}</p>
      <p class="me-tr pending">Translating to ${escapeHtml(langName(customerLang))}…</p>`, "me");
    node.setAttribute("data-testid", "call-reply");
    const line = node.querySelector(".me-tr");
    try {
      const data = await apiPost("/api/reply", { text: clean, target_language: customerLang });
      line.classList.remove("pending");
      line.innerHTML = `${icon("speaker")}<span>${escapeHtml(data.translated)}</span>`;
      if (data.warning) ctx.toast(data.warning, 4500);
      const replay = () => {
        const { audio, done } = playBase64Audio(data.audio_base64, data.mime);
        speakingUntil = Date.now() + 60_000;
        audio.onloadedmetadata = () => { speakingUntil = Date.now() + (audio.duration || 5) * 1000 + 500; };
        done.catch(() => ctx.toast("Tap the reply to play it for the caller.")).finally(() => { speakingUntil = Date.now() + 300; });
      };
      line.addEventListener("click", replay);
      line.setAttribute("role", "button");
      line.setAttribute("data-testid", "reply-play");
      replay();
    } catch (error) {
      line.classList.remove("pending");
      line.classList.add("err");
      line.textContent = error.message;
    }
  }

  const capture = createCapture({
    onCaption: addCustomer,
    onError: (error) => ctx.toast(error.message),
    onBusy: (value) => { busy = value; setStatus(); },
    onLevel: (rms) => bars.forEach((bar, i) => { bar.style.transform = `scaleY(${Math.max(0.2, Math.min(1, rms * 14) * (0.6 + (i % 3) / 5))})`; }),
    // Don't caption our own TTS reply coming out of the speaker.
    shouldDrop: (meta) => meta.startedAt < speakingUntil + CHUNK_MS && Date.now() < speakingUntil + CHUNK_MS,
  });

  function setListening(on) {
    listening = on;
    startBtn.hidden = on;
    stopBtn.hidden = !on;
    setStatus();
  }

  startBtn.addEventListener("click", async () => {
    beginCall();
    setListening(true);
    try {
      await capture.startMic(CHUNK_MS);
    } catch (error) {
      setListening(false);
      ctx.toast(error.message, 4500);
    }
  });
  stopBtn.addEventListener("click", () => { capture.stopMic(); setListening(false); });
  endBtn.addEventListener("click", endCall);
  root.querySelector("#call-sample").addEventListener("click", () => simulateCustomer());
  root.querySelector("#call-try-sample").addEventListener("click", (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.querySelector("span:last-child").textContent = "Sample running, English coming…";
    simulateCustomer().finally(() => {
      if (!button.isConnected) return;
      button.disabled = false;
      button.querySelector("span:last-child").textContent = "Try with a sample voice";
    });
  });
  root.querySelector("#reply-chips").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-reply]");
    if (chip) sendReply(chip.dataset.reply);
  });
  root.querySelector("#reply-form").addEventListener("submit", (event) => {
    event.preventDefault();
    sendReply(input.value);
    input.value = "";
  });

  async function simulateCustomer() {
    const url = CALL_SAMPLES[sampleIndex % CALL_SAMPLES.length];
    sampleIndex += 1;
    beginCall();
    await capture.playSamples([url]);
  }

  return {
    onShow() { clock.setVisible(true); },
    onHide() { clock.setVisible(false); if (listening) stopBtn.click(); },
    endCall,
    simulateCustomer,
    sendReply,
  };
}
